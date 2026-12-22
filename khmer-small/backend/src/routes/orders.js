import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { optionalAuth, requireAuth, requireSection, hasPermission } from '../middleware/auth.js';
import { AppError, asyncHandler, idParams, likeEscape, sendData } from '../utils/http.js';
import { fromCents, toCents, unitCents } from '../utils/money.js';
import { ACTIVE_PROMOTION, INVALID_COUPON, couponAmountCents } from '../utils/coupons.js';
import { ORDER_COLUMNS, hydrateOrders } from '../utils/serializers.js';
import { ORDER_STATUSES, changeOrderStatus } from '../utils/orders.js';
import { notify, notifyAdmins } from '../utils/notify.js';
import { audit } from '../utils/audit.js';
import { escapeTelegramHtml, sendTelegramMessage } from '../utils/telegram.js';

const router = Router();
idParams(router, 'id');

const orderSelect = `SELECT ${ORDER_COLUMNS} FROM orders o`;

const phone = z.string().trim().min(6).max(40);
const orderSchema = z.object({
  shipping_info: z.object({ name: z.string().trim().min(2).max(160), phone, address: z.string().trim().min(5).max(1000) }).optional(),
  address_id: z.coerce.number().int().positive().optional(),
  payment_method: z.string().optional().default('cod'),
  items: z.array(z.object({
    id: z.coerce.number().int().positive(),
    qty: z.coerce.number().int().min(1).max(99).optional(),
    quantity: z.coerce.number().int().min(1).max(99).optional()
  })).min(1).max(50).optional(),
  discount_code: z.string().trim().max(50).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  guest_email: z.string().trim().email().optional().nullable()
});

// Customers may cancel until the shop ships the order.
const CUSTOMER_CANCELLABLE = ['pending', 'confirmed', 'processing'];

router.post('/', optionalAuth, asyncHandler(async (req, res) => {
  const data = orderSchema.parse(req.body);
  const user = req.user ?? null;
  const method = /khqr/i.test(data.payment_method) ? 'khqr' : 'cod';

  // 1. Destination: typed in, or one of the signed-in user's saved addresses
  let info = data.shipping_info;
  if (!info && data.address_id) {
    if (!user) throw new AppError(401, 'សូមចូលគណនីជាមុនសិន', 'UNAUTHORIZED');
    const a = await query('SELECT * FROM addresses WHERE id=$1 AND user_id=$2', [data.address_id, user.id]);
    if (!a.rowCount) throw new AppError(422, 'រកមិនឃើញអាសយដ្ឋាន', 'ADDRESS_NOT_FOUND');
    const r = a.rows[0];
    info = { name: r.recipient_name, phone: r.phone, address: [r.detailed_address, r.sangkat_commune, r.khan_district, r.province_city].filter(Boolean).join(', ') };
  }
  if (!info) throw new AppError(422, 'សូមបំពេញព័ត៌មានដឹកជញ្ជូន', 'NO_SHIPPING_INFO');

  // 2. Items: explicit list, or the signed-in user's cart. Duplicate lines are merged BEFORE the stock check.
  let requested = data.items;
  const fromCart = !requested;
  if (fromCart) {
    if (!user) throw new AppError(422, 'សូមបន្ថែមទំនិញទៅក្នុងកន្ត្រកជាមុនសិន!', 'EMPTY_CART');
    const c = await query('SELECT ci.product_id AS id, ci.quantity FROM cart_items ci JOIN carts c ON c.id=ci.cart_id WHERE c.user_id=$1', [user.id]);
    requested = c.rows;
    if (!requested.length) throw new AppError(422, 'កន្ត្រកទំនិញទទេ', 'EMPTY_CART');
  }
  const wanted = new Map();
  for (const i of requested) {
    const key = String(i.id);
    wanted.set(key, (wanted.get(key) ?? 0) + Number(i.qty ?? i.quantity ?? 1));
  }
  for (const q of wanted.values()) if (q > 99) throw new AppError(422, 'ចំនួនអតិបរមា ៩៩ ក្នុងមួយទំនិញ', 'QTY_TOO_HIGH');

  const created = await withTransaction(async (client) => {
    const configured = await client.query(`SELECT content FROM cms_content WHERE key='settings'`);
    const methods = configured.rows[0]?.content?.payment_methods ?? {};
    if (methods[method] === false) throw new AppError(422, 'វិធីទូទាត់នេះត្រូវបានបិទបណ្តោះអាសន្ន', 'PAYMENT_METHOD_DISABLED');

    // 3. Lock product rows in a fixed order (no deadlocks) and price everything from the database.
    const ids = [...wanted.keys()];
    const rows = await client.query(
      'SELECT id,product_name,price,discount_percent,image_url,stock_quantity,is_active FROM products WHERE id=ANY($1::bigint[]) ORDER BY id FOR UPDATE',
      [ids]
    );
    if (rows.rowCount !== ids.length) throw new AppError(400, 'មានផលិតផលមិនត្រឹមត្រូវក្នុងកន្ត្រក', 'INVALID_PRODUCT');
    let subtotal = 0;
    const lines = rows.rows.map((p) => {
      const qty = wanted.get(String(p.id));
      if (!p.is_active) throw new AppError(400, `ផលិតផល ${p.product_name} មិនមានលក់ទៀតទេ`, 'PRODUCT_INACTIVE');
      if (p.stock_quantity < qty) throw new AppError(409, `ស្តុក ${p.product_name} មិនគ្រប់គ្រាន់ (នៅសល់ ${p.stock_quantity})`, 'OUT_OF_STOCK');
      const unit = unitCents(p.price, p.discount_percent);
      subtotal += unit * qty;
      return { p, qty, unit };
    });

    // 4. Coupon (recomputed here: the client's preview is never trusted)
    let discount = 0;
    let code = null;
    if (data.discount_code) {
      const promo = await client.query(`SELECT * FROM promotions WHERE lower(code)=lower($1) AND ${ACTIVE_PROMOTION} FOR UPDATE`, [data.discount_code]);
      if (!promo.rowCount) throw new AppError(422, INVALID_COUPON, 'INVALID_COUPON');
      discount = couponAmountCents(promo.rows[0], subtotal);
      code = promo.rows[0].code;
      await client.query('UPDATE promotions SET used_count=used_count+1 WHERE id=$1', [promo.rows[0].id]);
    }
    const setting = await client.query(`SELECT content FROM cms_content WHERE key='settings'`);
    const configuredFee = Number(setting.rows[0]?.content?.shipping_fee);
    const shippingFee = Number.isFinite(configuredFee) && configuredFee >= 0
      ? configuredFee
      : env.SHIPPING_FEE;
    const shipping = toCents(shippingFee);
    const total = subtotal - discount + shipping;

    // 5. Order + items
    const o = await client.query(
      `INSERT INTO orders(order_number,user_id,guest_name,guest_email,guest_phone,shipping_address,shipping_info,subtotal,shipping_cost,discount_amount,discount_code,total_amount,payment_method,notes)
       VALUES(gen_random_uuid()::text,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
      [user?.id ?? null, info.name, user?.email ?? data.guest_email ?? null, info.phone, info.address, JSON.stringify(info), fromCents(subtotal), fromCents(shipping), fromCents(discount), code, fromCents(total), method, data.notes || null]
    );
    const orderId = o.rows[0].id;
    const orderNumber = `KH-${10000 + Number(orderId)}`;
    await client.query('UPDATE orders SET order_number=$1 WHERE id=$2', [orderNumber, orderId]);
    for (const { p, qty, unit } of lines) {
      await client.query(
        'INSERT INTO order_items(order_id,product_id,product_name,image_url,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6,$7)',
        [orderId, p.id, p.product_name, p.image_url, qty, fromCents(unit), fromCents(unit * qty)]
      );
      await client.query('UPDATE products SET stock_quantity=stock_quantity-$1,sold_count=sold_count+$1,updated_at=NOW() WHERE id=$2', [qty, p.id]);
      if (p.stock_quantity - qty <= 5) {
        await notifyAdmins({ title: `ផលិតផលជិតអស់ស្តុក: ${p.product_name}`, message: `នៅសល់ ${p.stock_quantity - qty}`, type: 'stock', data: { product_id: p.id } }, client);
      }
    }
    await client.query('INSERT INTO payments(order_id,payment_method,amount,payment_status) VALUES($1,$2,$3,$4)', [orderId, method, fromCents(total), 'pending']);

    // 6. Remove only the ordered products from the cart (not the whole cart)
    if (user) {
      await client.query('DELETE FROM cart_items ci USING carts c WHERE ci.cart_id=c.id AND c.user_id=$1 AND ci.product_id=ANY($2::bigint[])', [user.id, ids]);
    }
    await notify(user?.id, { title: `ការបញ្ជាទិញ ${orderNumber} ត្រូវបានទទួល`, message: 'យើងកំពុងរៀបចំឥវ៉ាន់របស់អ្នក', type: 'order', data: { order_id: orderId } }, client);
    await notifyAdmins({ title: `ការបញ្ជាទិញថ្មី ${orderNumber}`, message: `សរុប $${fromCents(total).toFixed(2)}`, type: 'order', data: { order_id: orderId } }, client);
    return orderId;
  });

  const r = await query(`${orderSelect} WHERE o.id=$1`, [created]);
  const [order] = await hydrateOrders(r.rows);
  const paymentLabel = order.payment_method === 'khqr'
    ? 'KHQR (កំពុងរង់ចាំការផ្ទៀងផ្ទាត់)'
    : 'COD (ទូទាត់ពេលទទួលទំនិញ)';
  void sendTelegramMessage(
    `🛒 <b>ការបញ្ជាទិញថ្មី</b>\n\n` +
    `លេខ Order: ${escapeTelegramHtml(order.order_number)}\n` +
    `អតិថិជន: ${escapeTelegramHtml(order.guest_name || order.shipping_info?.name || 'អតិថិជន')}\n` +
    `ទូរស័ព្ទ: ${escapeTelegramHtml(order.guest_phone || '')}\n` +
    `វិធីទូទាត់: ${paymentLabel}\n` +
    `សរុប: $${Number(order.total_amount).toFixed(2)}`
  );
  sendData(res, order, 201);
}));

router.get('/my-orders', requireAuth, asyncHandler(async (req, res) => {
  const r = await query(`${orderSelect} WHERE o.user_id=$1 ORDER BY o.created_at DESC, o.id DESC LIMIT 200`, [req.user.id]);
  sendData(res, await hydrateOrders(r.rows));
}));

// Admin: every order (filter by ?status=, search by ?search=)
const listAdminOrders = async (req, res) => {
  const where = [];
  const params = [];
  if (ORDER_STATUSES.includes(req.query.status)) {
    params.push(req.query.status);
    where.push(`o.order_status=$${params.length}`);
  }
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
  if (search) {
    params.push(`%${likeEscape(search)}%`);
    where.push(`(o.order_number ILIKE $${params.length} ESCAPE '\\' OR o.guest_name ILIKE $${params.length} ESCAPE '\\' OR o.guest_phone ILIKE $${params.length} ESCAPE '\\')`);
  }
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
  const r = await query(
    `${orderSelect} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY o.created_at DESC, o.id DESC LIMIT ${limit}`,
    params
  );
  sendData(res, await hydrateOrders(r.rows));
};

router.get('/admin', requireAuth, requireSection('orders'), asyncHandler(listAdminOrders));
router.get('/', requireAuth, requireSection('orders'), asyncHandler(listAdminOrders));

async function readableOrder(req, id) {
  const r = await query(`${orderSelect} WHERE o.id=$1`, [id]);
  const o = r.rows[0];
  if (!o) return null;
  if (hasPermission(req.user, 'orders') || String(o.user_id) === String(req.user.id)) return o;
  return null; // 404 (not 403) so other people's order ids can't be probed
}

router.get('/:id/status', requireAuth, asyncHandler(async (req, res) => {
  const order = await readableOrder(req, req.params.id);
  if (!order) throw new AppError(404, 'រកមិនឃើញការបញ្ជាទិញ');
  const payment = await query(
    'SELECT payment_status,paid_at FROM payments WHERE order_id=$1 ORDER BY id DESC LIMIT 1',
    [req.params.id],
  );
  sendData(res, {
    order_id: order.order_id,
    order_number: order.order_number,
    order_status: order.order_status,
    payment_status: payment.rows[0]?.payment_status ?? order.payment_status,
    paid_at: payment.rows[0]?.paid_at ?? null,
  });
}));

router.get('/:id/payment', requireAuth, asyncHandler(async (req, res) => {
  if (!(await readableOrder(req, req.params.id))) throw new AppError(404, 'រកមិនឃើញការបញ្ជាទិញ');
  const r = await query('SELECT id AS payment_id,order_id,payment_method,amount,payment_status AS status,payment_status,provider_reference,paid_at,created_at FROM payments WHERE order_id=$1', [req.params.id]);
  if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញការទូទាត់');
  sendData(res, { ...r.rows[0], amount: Number(r.rows[0].amount) });
}));

router.get('/:id/shipment', requireAuth, asyncHandler(async (req, res) => {
  if (!(await readableOrder(req, req.params.id))) throw new AppError(404, 'រកមិនឃើញការបញ្ជាទិញ');
  const r = await query('SELECT id,order_id,tracking_number,courier_name,status,created_at,updated_at FROM shipments WHERE order_id=$1', [req.params.id]);
  if (!r.rowCount) throw new AppError(404, 'មិនទាន់មានព័ត៌មានដឹកជញ្ជូន');
  sendData(res, r.rows[0]);
}));

router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const o = await readableOrder(req, req.params.id);
  if (!o) throw new AppError(404, 'រកមិនឃើញការបញ្ជាទិញ');
  const [order] = await hydrateOrders([o]);
  sendData(res, order);
}));

router.put('/:id/cancel', requireAuth, asyncHandler(async (req, res) => {
  const mine = await query('SELECT id,order_status FROM orders WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
  if (!mine.rowCount) throw new AppError(404, 'រកមិនឃើញការបញ្ជាទិញ');
  if (!CUSTOMER_CANCELLABLE.includes(mine.rows[0].order_status)) throw new AppError(409, 'មិនអាចបោះបង់ Order នេះបានទេ', 'NOT_CANCELLABLE');
  const { order } = await withTransaction((c) => changeOrderStatus(c, req.params.id, 'cancelled'));
  sendData(res, { order_id: Number(order.id), id: Number(order.id), order_status: order.order_status, status: order.order_status });
}));

router.put('/:id/status', requireAuth, requireSection('orders'), asyncHandler(async (req, res) => {
  const { status } = z.object({ status: z.preprocess((v) => (typeof v === 'string' ? v.toLowerCase() : v), z.enum(ORDER_STATUSES, { error: 'ស្ថានភាពមិនត្រឹមត្រូវ' })) }).parse(req.body);
  const { order, changed } = await withTransaction((c) => changeOrderStatus(c, req.params.id, status));
  if (changed) await audit(req, 'order_status_changed', 'order', req.params.id, { status });
  sendData(res, { order_id: order.id, id: order.id, order_status: order.order_status, status: order.order_status, payment_status: order.payment_status });
}));

router.post('/:id/confirm-payment', requireAuth, requireSection('orders'), asyncHandler(async (req, res) => {
  const orderId = Number(req.params.id);
  const channel = String(req.body?.channel || 'CASH').trim().slice(0, 40);
  const txRef = String(req.body?.transaction_ref || '').trim().slice(0, 120) || channel;

  const payload = await withTransaction(async (client) => {
    const oRes = await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
    if (!oRes.rowCount) throw new AppError(404, 'រកមិនឃើញការបញ្ជាទិញ');
    const order = oRes.rows[0];
    if (order.order_status === 'cancelled') {
      throw new AppError(409, 'Order ដែលលុបចោលហើយមិនអាចបញ្ជាក់ទូទាត់បានទេ', 'ORDER_CANCELLED');
    }

    const pRes = await client.query(
      'SELECT * FROM payments WHERE order_id=$1 ORDER BY id DESC LIMIT 1 FOR UPDATE',
      [orderId]
    );

    let payment;
    if (pRes.rowCount) {
      const updP = await client.query(
        `UPDATE payments
         SET payment_status='paid',
             provider_reference=COALESCE(NULLIF($1,''), provider_reference),
             paid_at=COALESCE(paid_at, NOW())
         WHERE id=$2 RETURNING *`,
        [txRef, pRes.rows[0].id]
      );
      payment = updP.rows[0];
    } else {
      const insP = await client.query(
        `INSERT INTO payments(order_id,payment_method,amount,payment_status,provider_reference,paid_at)
         VALUES($1,$2,$3,'paid',$4,NOW()) RETURNING *`,
        [orderId, order.payment_method || 'cod', order.total_amount, txRef]
      );
      payment = insP.rows[0];
    }

    const nextStatus = order.order_status === 'pending' ? 'confirmed' : order.order_status;
    const updO = await client.query(
      `UPDATE orders
       SET payment_status='paid', order_status=$1, updated_at=NOW()
       WHERE id=$2 RETURNING *`,
      [nextStatus, orderId]
    );

    await notify(
      order.user_id,
      {
        title: `ការទូទាត់ ${order.order_number} ត្រូវបានបញ្ជាក់`,
        message: `បានទទួលការទូទាត់ ($${Number(order.total_amount).toFixed(2)})`,
        type: 'payment',
        data: { order_id: orderId }
      },
      client
    );

    return { order: updO.rows[0], payment };
  });

  await audit(req, 'order_payment_confirmed', 'order', orderId, { channel, txRef });
  sendData(res, payload);
}));

export default router;