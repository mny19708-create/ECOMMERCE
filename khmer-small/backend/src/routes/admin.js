import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { requireAuth, requireStaff, requireAdmin, requireSection, STAFF_SECTIONS } from '../middleware/auth.js';
import { AppError, asyncHandler, idParams, likeEscape, sendData } from '../utils/http.js';
import { audit } from '../utils/audit.js';
import { refreshProductRating } from './reviews.js';

const router = Router();
idParams(router, 'id');
router.use(requireAuth, requireStaff);
// Staff access is granted per module; settings, staff accounts, audit logs, customer deactivation and review deletion remain admin-only.
router.use('/promotions', requireSection('promotions'));
router.use('/cms', requireSection('cms'));
router.use('/staff', requireAdmin);
router.use('/settings', requireAdmin);

// ---- dashboard / audit (also mounted at /api/dashboard/stats and /api/audit-logs) ----
export const dashboardStats = asyncHandler(async (req, res) => {
  const [rev, paid, orders, users, products, byStatus, low, recent, trend] = await Promise.all([
    query(`SELECT COALESCE(SUM(total_amount),0) AS total FROM orders WHERE order_status<>'cancelled'`),
    query(`SELECT COALESCE(SUM(total_amount),0) AS total FROM orders WHERE payment_status='paid'`),
    query('SELECT COUNT(*)::int AS count FROM orders'),
    query(`SELECT COUNT(*)::int AS count FROM users WHERE role='customer'`),
    query('SELECT COUNT(*)::int AS count FROM products WHERE is_active=TRUE'),
    query('SELECT order_status, COUNT(*)::int AS n FROM orders GROUP BY order_status'),
    query('SELECT id AS product_id,product_name,stock_quantity,low_stock_threshold FROM products WHERE is_active=TRUE AND stock_quantity<=low_stock_threshold ORDER BY stock_quantity,id LIMIT 10'),
    query(`SELECT id,order_number,guest_name AS customer_name,guest_name AS customer,total_amount AS total,order_status AS status FROM orders ORDER BY created_at DESC,id DESC LIMIT 5`),
    query(`SELECT to_char(d::date,'YYYY-MM-DD') AS day, COALESCE(SUM(o.total_amount),0) AS revenue, COUNT(o.id)::int AS orders
           FROM generate_series((NOW() AT TIME ZONE 'Asia/Phnom_Penh')::date-6,(NOW() AT TIME ZONE 'Asia/Phnom_Penh')::date,'1 day') d
           LEFT JOIN orders o ON (o.created_at AT TIME ZONE 'Asia/Phnom_Penh')::date=d::date AND o.order_status<>'cancelled'
           GROUP BY d ORDER BY d`)
  ]);
  const stats = {
    total_sales: Number(rev.rows[0].total),
    total_revenue: Number(rev.rows[0].total),
    paid_revenue: Number(paid.rows[0].total),
    total_orders: orders.rows[0].count,
    total_users: users.rows[0].count,
    total_products: products.rows[0].count,
    orders_by_status: Object.fromEntries(byStatus.rows.map((r) => [r.order_status, r.n])),
    low_stock: low.rows,
    revenue_last_7_days: trend.rows.map((r) => ({ day: r.day, revenue: Number(r.revenue), orders: r.orders })),
    recent_orders: recent.rows.map((r) => ({ ...r, total: Number(r.total) }))
  };
  if (req.user.role !== 'admin') {
    // staff: operational numbers only, no revenue figures
    for (const k of ['total_sales', 'total_revenue', 'paid_revenue', 'revenue_last_7_days']) delete stats[k];
    stats.recent_orders = stats.recent_orders.map(({ total, ...rest }) => rest);
  }
  sendData(res, stats);
});
router.get('/dashboard/stats', requireSection('dashboard'), dashboardStats);

export const auditLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const offset = (Math.max(1, Number(req.query.page) || 1) - 1) * limit;
  const action = typeof req.query.action === 'string' && req.query.action ? req.query.action.slice(0, 64) : null;
  const r = await query(`SELECT id,user_name AS "user",action,entity,entity_id,ip_address,meta,created_at FROM audit_logs WHERE ($1::text IS NULL OR action=$1) ORDER BY id DESC LIMIT $2 OFFSET $3`, [action, limit, offset]);
  sendData(res, r.rows);
});
router.get('/audit-logs', requireAdmin, auditLogs);

// ---- customers ----
const customerSql = `SELECT u.id AS user_id,u.id,u.full_name,u.full_name AS name,u.email,u.phone,u.role,u.is_active,u.created_at,
    COUNT(o.id) FILTER (WHERE o.order_status<>'cancelled')::int AS total_orders,
    COALESCE(SUM(o.total_amount) FILTER (WHERE o.order_status<>'cancelled'),0) AS total_spent
  FROM users u LEFT JOIN orders o ON o.user_id=u.id`;

router.get('/customers', requireSection('customers'), asyncHandler(async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
  const like = search ? `%${likeEscape(search)}%` : null;
  const r = await query(
    `${customerSql} WHERE u.role='customer' AND ($1::text IS NULL OR u.full_name ILIKE $1 ESCAPE '\\' OR u.email ILIKE $1 ESCAPE '\\' OR u.phone ILIKE $1 ESCAPE '\\')
     GROUP BY u.id ORDER BY u.created_at DESC LIMIT 500`, [like]);
  sendData(res, r.rows.map((x) => ({ ...x, total_spent: Number(x.total_spent) })));
}));

router.get('/customers/:id', requireSection('customers'), asyncHandler(async (req, res) => {
  const r = await query(`${customerSql} WHERE u.id=$1 AND u.role='customer' GROUP BY u.id`, [req.params.id]);
  if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញអតិថិជន');
  const orders = await query('SELECT id AS order_id,order_number,total_amount,order_status,created_at FROM orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20', [req.params.id]);
  sendData(res, { ...r.rows[0], total_spent: Number(r.rows[0].total_spent), recent_orders: orders.rows.map((o) => ({ ...o, total_amount: Number(o.total_amount) })) });
}));

// Deactivating (not deleting) keeps order history and revokes access immediately.
router.put('/customers/:id', requireAdmin, asyncHandler(async (req, res) => {
  const { is_active } = z.object({ is_active: z.boolean({ error: 'is_active ត្រូវតែជា true/false' }) }).parse(req.body);
  if (String(req.params.id) === String(req.user.id)) throw new AppError(422, 'អ្នកមិនអាចបិទគណនីខ្លួនឯងបានទេ', 'SELF_LOCKOUT');
  const r = await query('UPDATE users SET is_active=$1,token_version=token_version+1,updated_at=NOW() WHERE id=$2 AND role=\'customer\' RETURNING id AS user_id,full_name,email,role,is_active', [is_active, req.params.id]);
  if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញអតិថិជន');
  await audit(req, is_active ? 'user_activated' : 'user_deactivated', 'user', req.params.id);
  sendData(res, r.rows[0]);
}));

// ---- staff accounts (admin only) ----
const staffSql = 'SELECT id AS user_id,id,full_name,full_name AS name,email,phone,role,permissions,is_active,created_at FROM users';
router.get('/staff', asyncHandler(async (_req, res) => {
  const r = await query(`${staffSql} WHERE role='staff' ORDER BY created_at DESC LIMIT 500`);
  sendData(res, r.rows);
}));

router.post('/staff', asyncHandler(async (req, res) => {
  const d = z.object({
    name: z.string().trim().min(2, 'សូមបញ្ចូលឈ្មោះ').max(160),
    email: z.string().trim().toLowerCase().email('អ៊ីមែលមិនត្រឹមត្រូវ').max(255),
    password: z.string().min(8, 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៨ តួអក្សរ').max(72),
    phone: z.string().trim().max(40).optional()
  }).parse(req.body);
  const hash = await bcrypt.hash(d.password, env.BCRYPT_ROUNDS);
  let r;
  try {
    r = await query(`INSERT INTO users(full_name,email,phone,password_hash,role) VALUES($1,$2,$3,$4,'staff') RETURNING id AS user_id,id,full_name,full_name AS name,email,phone,role,permissions,is_active,created_at`,
      [d.name, d.email, d.phone || null, hash]);
  } catch (e) {
    if (e.code === '23505') throw new AppError(409, 'អ៊ីមែលនេះត្រូវបានប្រើរួចហើយ', 'EMAIL_TAKEN');
    throw e;
  }
  await audit(req, 'staff_created', 'user', r.rows[0].id);
  sendData(res, r.rows[0], 201);
}));

// Only fields present in the body change. Deactivating or resetting the password revokes old tokens.
router.put('/staff/:id', asyncHandler(async (req, res) => {
  const d = z.object({
    name: z.string().trim().min(2).max(160).optional(),
    phone: z.string().trim().max(40).optional(),
    is_active: z.boolean().optional(),
    permissions: z.array(z.enum(STAFF_SECTIONS)).max(STAFF_SECTIONS.length).optional(),
    password: z.string().min(8, 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៨ តួអក្សរ').max(72).optional()
  }).parse(req.body ?? {});
  const old = await query(`SELECT * FROM users WHERE id=$1 AND role='staff'`, [req.params.id]);
  if (!old.rowCount) throw new AppError(404, 'រកមិនឃើញបុគ្គលិក');
  const u = old.rows[0];
  const hash = d.password ? await bcrypt.hash(d.password, env.BCRYPT_ROUNDS) : null;
  const revoke = d.is_active === false || !!hash;
  const r = await query(
    `UPDATE users SET full_name=$1,phone=$2,is_active=$3,permissions=$4::jsonb,password_hash=COALESCE($5,password_hash),token_version=token_version+$6::int,updated_at=NOW()
     WHERE id=$7 AND role='staff' RETURNING id AS user_id,id,full_name,full_name AS name,email,phone,role,permissions,is_active,created_at`,
    [d.name ?? u.full_name, d.phone ?? u.phone, d.is_active ?? u.is_active, JSON.stringify(d.permissions ?? u.permissions), hash, revoke ? 1 : 0, req.params.id]);
  await audit(req, 'staff_updated', 'user', req.params.id, { fields: Object.keys(d).filter((k) => k !== 'password') });
  sendData(res, r.rows[0]);
}));

// ---- catalogue / orders (admin views, including inactive products) ----
router.get('/products', requireSection('products'), asyncHandler(async (_req, res) => {
  const r = await query('SELECT id AS product_id,id,category_id,product_name,description,price,stock_quantity,discount_percent,image_url,sold_count,average_rating,is_active,low_stock_threshold FROM products ORDER BY created_at DESC');
  sendData(res, r.rows.map((p) => ({ ...p, price: Number(p.price), discount_percent: Number(p.discount_percent) })));
}));

// ---- stock: restock (+N) / reduce (-N), with history ----
// One atomic statement: the row is locked, and the result can never go below zero.
router.post('/products/:id/stock', requireSection('products'), asyncHandler(async (req, res) => {
  const d = z.object({
    delta: z.coerce.number({ error: 'ចំនួនមិនត្រឹមត្រូវ' }).int('ចំនួនត្រូវតែជាចំនួនគត់').refine((n) => n !== 0, 'ចំនួនមិនអាចជា 0').refine((n) => Math.abs(n) <= 100000, 'ចំនួនធំពេក'),
    reason: z.enum(['restock', 'correction']).optional(),
    note: z.string().trim().max(300).optional()
  }).parse(req.body);
  const reason = d.reason ?? (d.delta > 0 ? 'restock' : 'correction');
  const out = await withTransaction(async (c) => {
    const r = await c.query(
      `UPDATE products SET stock_quantity=stock_quantity+$1,updated_at=NOW() WHERE id=$2 AND stock_quantity+$1>=0
       RETURNING id AS product_id,product_name,stock_quantity,low_stock_threshold`, [d.delta, req.params.id]);
    if (!r.rowCount) {
      const exists = await c.query('SELECT stock_quantity FROM products WHERE id=$1', [req.params.id]);
      if (!exists.rowCount) throw new AppError(404, 'រកមិនឃើញផលិតផល');
      throw new AppError(422, `ស្តុកមិនអាចតិចជាង 0 (ស្តុកបច្ចុប្បន្ន ${exists.rows[0].stock_quantity})`, 'STOCK_NEGATIVE');
    }
    await c.query('INSERT INTO stock_movements(product_id,delta,stock_after,reason,note,user_id,user_name) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [req.params.id, d.delta, r.rows[0].stock_quantity, reason, d.note || null, req.user.id, req.user.full_name ?? null]);
    return r.rows[0];
  });
  await audit(req, 'stock_changed', 'product', req.params.id, { delta: d.delta, reason });
  sendData(res, { ...out, stock: out.stock_quantity, delta: d.delta, low_stock: out.stock_quantity <= out.low_stock_threshold });
}));

router.get('/products/:id/stock-history', requireSection('products'), asyncHandler(async (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const r = await query('SELECT id,delta,stock_after,reason,note,user_name,created_at FROM stock_movements WHERE product_id=$1 ORDER BY id DESC LIMIT $2', [req.params.id, limit]);
  sendData(res, r.rows);
}));

router.put('/products/:id/low-stock-threshold', requireSection('products'), asyncHandler(async (req, res) => {
  const { low_stock_threshold } = z.object({ low_stock_threshold: z.coerce.number().int().min(0).max(100000) }).parse(req.body);
  const r = await query('UPDATE products SET low_stock_threshold=$1,updated_at=NOW() WHERE id=$2 RETURNING id AS product_id,low_stock_threshold', [low_stock_threshold, req.params.id]);
  if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញផលិតផល');
  sendData(res, r.rows[0]);
}));

// ---- reviews: published / pending / reported ----
const STATUSES = ['published', 'pending', 'reported'];
router.get('/reviews', requireSection('reviews'), asyncHandler(async (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : null;
  const r = await query(
    `SELECT rv.id AS review_id,rv.id,rv.product_id,rv.rating,rv.comment,rv.status,rv.created_at,
            COALESCE(u.full_name,'អតិថិជន') AS customer_name,COALESCE(u.full_name,'អតិថិជន') AS author,p.product_name
     FROM reviews rv LEFT JOIN users u ON u.id=rv.user_id JOIN products p ON p.id=rv.product_id
     WHERE ($1::text IS NULL OR rv.status=$1) ORDER BY rv.created_at DESC LIMIT 500`, [status]);
  sendData(res, r.rows);
}));

router.put('/reviews/:id', requireSection('reviews'), asyncHandler(async (req, res) => {
  // Legacy values from the earlier boolean API are still understood.
  const raw = req.body?.status === 'approved' || req.body?.status === true ? 'published' : req.body?.status === false ? 'pending' : req.body?.status;
  const { status } = z.object({ status: z.enum(STATUSES, { error: 'ស្ថានភាពមិនត្រឹមត្រូវ' }) }).parse({ status: raw });
  const row = await withTransaction(async (c) => {
    const r = await c.query('UPDATE reviews SET status=$1 WHERE id=$2 RETURNING id AS review_id,product_id,status', [status, req.params.id]);
    if (r.rowCount) await refreshProductRating(c, r.rows[0].product_id);
    return r.rows[0];
  });
  if (!row) throw new AppError(404, 'រកមិនឃើញ Review');
  await audit(req, 'review_moderated', 'review', req.params.id, { status });
  sendData(res, row);
}));

router.delete('/reviews/:id', requireAdmin, asyncHandler(async (req, res) => {
  const row = await withTransaction(async (c) => {
    const r = await c.query('DELETE FROM reviews WHERE id=$1 RETURNING id,product_id', [req.params.id]);
    if (r.rowCount) await refreshProductRating(c, r.rows[0].product_id);
    return r.rows[0];
  });
  if (!row) throw new AppError(404, 'រកមិនឃើញ Review');
  await audit(req, 'review_deleted', 'review', req.params.id);
  sendData(res, { deleted: true });
}));

// ---- promotions (coupons) ----
const num = (s) => z.preprocess((v) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v), s);
const dateTime = z.preprocess((v) => (v === '' ? null : v), z.string().datetime({ offset: true }).nullable());
const promoOut = (p) => ({
  id: p.id, code: p.code, discount_percent: Number(p.discount_percent), starts_at: p.starts_at, ends_at: p.ends_at,
  min_order: Number(p.min_order), max_discount: p.max_discount == null ? null : Number(p.max_discount),
  usage_limit: p.usage_limit, used_count: p.used_count, is_active: p.is_active, status: p.is_active ? 'active' : 'inactive',
  apply_to: p.apply_to || 'all', product_ids: (p.product_ids || []).map(Number)
});
// The admin UI sends `status: 'active'|'inactive'`; the DB column is the boolean is_active.
const withAliases = (o = {}) => ({ ...o, is_active: o.is_active ?? (typeof o.status === 'string' ? o.status === 'active' : undefined) });
const promoFields = {
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{3,50}$/, 'កូដមាន ៣-៥០ តួអក្សរ (A-Z, 0-9, - _)'),
  discount_percent: num(z.number({ error: 'សូមបញ្ចូលភាគរយបញ្ចុះ' }).min(0.01, 'ភាគរយត្រូវធំជាង 0').max(100, 'ភាគរយមិនអាចលើស ១០០')),
  starts_at: dateTime, ends_at: dateTime,
  min_order: num(z.number().min(0)),
  max_discount: num(z.number().min(0).nullable()),
  usage_limit: num(z.number().int().min(1).nullable()),
  is_active: z.boolean(),
  apply_to: z.enum(['all', 'selected']).default('all'),
  product_ids: z.array(z.coerce.number().int().positive()).optional().default([])
};

router.get('/promotions', asyncHandler(async (_req, res) => {
  const r = await query(`SELECT promotions.*, COALESCE(
    (SELECT array_agg(pp.product_id::int) FROM promotion_products pp WHERE pp.promotion_id=promotions.id),
    '{}'
  ) AS product_ids FROM promotions ORDER BY promotions.created_at DESC`);
  sendData(res, r.rows.map(promoOut));
}));

router.post('/promotions', asyncHandler(async (req, res) => {
  const d = z.preprocess(withAliases, z.object({
    ...promoFields,
    starts_at: promoFields.starts_at.optional(), ends_at: promoFields.ends_at.optional(),
    min_order: promoFields.min_order.default(0), max_discount: promoFields.max_discount.optional(),
    usage_limit: promoFields.usage_limit.optional(), is_active: promoFields.is_active.default(true)
  })).parse(req.body);
  if (d.starts_at && d.ends_at && d.ends_at < d.starts_at) throw new AppError(422, 'កាលបរិច្ឆេទបញ្ចប់ត្រូវនៅក្រោយកាលបរិច្ឆេទចាប់ផ្តើម');
  if (d.apply_to === 'selected' && d.product_ids.length === 0) throw new AppError(422, 'សូមជ្រើសរើសផលិតផលយ៉ាងតិច ១ មុខ');
  const r = await withTransaction(async (client) => {
    const created = await client.query(
      'INSERT INTO promotions(code,discount_percent,starts_at,ends_at,min_order,max_discount,usage_limit,is_active,apply_to) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
      [d.code.toUpperCase(), d.discount_percent, d.starts_at ?? null, d.ends_at ?? null, d.min_order, d.max_discount ?? null, d.usage_limit ?? null, d.is_active, d.apply_to]
    );
    if (d.apply_to === 'selected') {
      await client.query(
        `INSERT INTO promotion_products(promotion_id,product_id)
         SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING`,
        [created.rows[0].id, d.product_ids]
      );
    }
    return created.rows[0];
  });
  await audit(req, 'promotion_created', 'promotion', r.id);
  sendData(res, promoOut({ ...r, product_ids: d.apply_to === 'selected' ? d.product_ids : [] }), 201);
}));

router.put('/promotions/:id', asyncHandler(async (req, res) => {
  const d = z.preprocess(withAliases, z.object({
    code: promoFields.code.optional(),
    discount_percent: promoFields.discount_percent.optional(),
    starts_at: promoFields.starts_at.optional().nullable(),
    ends_at: promoFields.ends_at.optional().nullable(),
    min_order: promoFields.min_order.optional(),
    max_discount: promoFields.max_discount.optional(),
    usage_limit: promoFields.usage_limit.optional(),
    is_active: promoFields.is_active.optional(),
    apply_to: z.enum(['all', 'selected']).optional(),
    product_ids: z.array(z.coerce.number().int().positive()).optional()
  })).parse(req.body);
  const old = await query(`SELECT promotions.*, COALESCE(
    (SELECT array_agg(pp.product_id::int) FROM promotion_products pp WHERE pp.promotion_id=promotions.id),
    '{}'
  ) AS product_ids FROM promotions WHERE promotions.id=$1`, [req.params.id]);
  if (!old.rowCount) throw new AppError(404, 'រកមិនឃើញ Promotion');
  const p = old.rows[0];
  const pick = (k) => (d[k] === undefined ? p[k] : d[k]);
  const applyTo = pick('apply_to');
  const productIds = d.product_ids ?? p.product_ids ?? [];
  if (applyTo === 'selected' && productIds.length === 0) throw new AppError(422, 'សូមជ្រើសរើសផលិតផលយ៉ាងតិច ១ មុខ');
  const r = await withTransaction(async (client) => {
    const updated = await client.query(
      'UPDATE promotions SET code=$1,discount_percent=$2,starts_at=$3,ends_at=$4,min_order=$5,max_discount=$6,usage_limit=$7,is_active=$8,apply_to=$9 WHERE id=$10 RETURNING *',
      [d.code ? d.code.toUpperCase() : p.code, pick('discount_percent'), pick('starts_at'), pick('ends_at'), pick('min_order'), pick('max_discount'), pick('usage_limit'), pick('is_active'), applyTo, req.params.id]
    );
    await client.query('DELETE FROM promotion_products WHERE promotion_id=$1', [req.params.id]);
    if (applyTo === 'selected') {
      await client.query(
        `INSERT INTO promotion_products(promotion_id,product_id)
         SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING`,
        [req.params.id, productIds.map(Number)]
      );
    }
    return updated.rows[0];
  });
  await audit(req, 'promotion_updated', 'promotion', req.params.id);
  sendData(res, promoOut({ ...r, product_ids: applyTo === 'selected' ? productIds : [] }));
}));

router.delete('/promotions/:id', asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM promotions WHERE id=$1 RETURNING id', [req.params.id]);
  if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញ Promotion');
  await audit(req, 'promotion_deleted', 'promotion', req.params.id);
  sendData(res, { deleted: true });
}));

// ---- CMS (public GET lives in system.js) ----
router.get('/settings/shipping', asyncHandler(async (_req, res) => {
  const r = await query(`SELECT content FROM cms_content WHERE key='settings'`);
  const fee = Number(r.rows[0]?.content?.shipping_fee);
  sendData(res, {
    shipping_fee: Number.isFinite(fee) && fee >= 0 ? fee : env.SHIPPING_FEE
  });
}));

router.put('/settings/shipping', asyncHandler(async (req, res) => {
  const d = z.object({
    shipping_fee: z.coerce.number({ error: 'តម្លៃដឹកជញ្ជូនមិនត្រឹមត្រូវ' }).min(0).max(1000)
  }).parse(req.body);
  const prev = await query(`SELECT content FROM cms_content WHERE key='settings'`);
  const settings = { ...(prev.rows[0]?.content ?? {}), shipping_fee: d.shipping_fee };
  await query(
    `INSERT INTO cms_content(key,content,updated_by) VALUES('settings',$1,$2)
     ON CONFLICT(key) DO UPDATE SET content=EXCLUDED.content,updated_by=EXCLUDED.updated_by,updated_at=NOW()`,
    [JSON.stringify(settings), req.user.id]
  );
  await audit(req, 'shipping_fee_updated', 'settings', 'shipping', { shipping_fee: d.shipping_fee });
  sendData(res, { shipping_fee: d.shipping_fee });
}));

const defaultStoreInfo = { name: 'Khmer Handmade & Souvenir', phone: '', email: '', address: '' };
const defaultPaymentMethods = { cod: true, khqr: true };

router.get('/settings', asyncHandler(async (_req, res) => {
  const r = await query(`SELECT content FROM cms_content WHERE key='settings'`);
  const settings = r.rows[0]?.content ?? {};
  sendData(res, {
    store_info: { ...defaultStoreInfo, ...(settings.store_info ?? {}) },
    payment_methods: { ...defaultPaymentMethods, ...(settings.payment_methods ?? {}) },
    shipping_fee: Number(settings.shipping_fee ?? env.SHIPPING_FEE)
  });
}));

router.put('/settings/store', asyncHandler(async (req, res) => {
  const storeInfo = z.object({
    name: z.string().trim().min(1).max(160),
    phone: z.string().trim().max(40),
    email: z.string().trim().email().max(254).or(z.literal('')),
    address: z.string().trim().max(500)
  }).strict().parse(req.body);
  const prev = await query(`SELECT content FROM cms_content WHERE key='settings'`);
  const settings = { ...(prev.rows[0]?.content ?? {}), store_info: storeInfo };
  await query(
    `INSERT INTO cms_content(key,content,updated_by) VALUES('settings',$1,$2)
     ON CONFLICT(key) DO UPDATE SET content=EXCLUDED.content,updated_by=EXCLUDED.updated_by,updated_at=NOW()`,
    [JSON.stringify(settings), req.user.id]
  );
  await audit(req, 'store_info_updated', 'settings', 'store');
  sendData(res, { store_info: storeInfo });
}));

router.put('/settings/payments', asyncHandler(async (req, res) => {
  const paymentMethods = z.object({ cod: z.boolean(), khqr: z.boolean() })
    .strict()
    .refine((methods) => methods.cod || methods.khqr, 'ត្រូវបើកយ៉ាងតិចមួយវិធីទូទាត់')
    .parse(req.body);
  const prev = await query(`SELECT content FROM cms_content WHERE key='settings'`);
  const settings = { ...(prev.rows[0]?.content ?? {}), payment_methods: paymentMethods };
  await query(
    `INSERT INTO cms_content(key,content,updated_by) VALUES('settings',$1,$2)
     ON CONFLICT(key) DO UPDATE SET content=EXCLUDED.content,updated_by=EXCLUDED.updated_by,updated_at=NOW()`,
    [JSON.stringify(settings), req.user.id]
  );
  await audit(req, 'payment_methods_updated', 'settings', 'payments', paymentMethods);
  sendData(res, { payment_methods: paymentMethods });
}));

const cmsSchema = z.object({
  hero: z.object({ title: z.string().max(300), subtitle: z.string().max(600), image: z.string().max(2048) }).partial().optional(),
  story: z.object({ title: z.string().max(300), content: z.string().max(20000) }).partial().optional(),
  faqs: z.array(z.object({ question: z.string().trim().max(500), answer: z.string().trim().max(5000) })).max(100).optional(),
  policy: z.string().max(20000).optional(),
  contact: z.object({ phone: z.string().max(40), email: z.string().max(254), address: z.string().max(500) }).partial().optional()
}).strict();

router.post('/cms', asyncHandler(async (req, res) => {
  const content = cmsSchema.parse(req.body);
  const prev = await query(`SELECT content FROM cms_content WHERE key='site'`);
  const merged = { ...(prev.rows[0]?.content ?? {}), ...content };
  await query(
    `INSERT INTO cms_content(key,content,updated_by) VALUES('site',$1,$2) ON CONFLICT(key) DO UPDATE SET content=EXCLUDED.content,updated_by=EXCLUDED.updated_by,updated_at=NOW()`,
    [JSON.stringify(merged), req.user.id]
  );
  await audit(req, 'cms_updated', 'cms', 'site');
  res.json({ success: true, message: 'រក្សាទុកបានជោគជ័យ', data: merged });
}));

export default router;
