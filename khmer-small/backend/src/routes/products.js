import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireSection, requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, idParams, likeEscape, sendData } from '../utils/http.js';
import { productOut } from '../utils/serializers.js';
import { audit } from '../utils/audit.js';

const router = Router();
idParams(router, 'id');
const productSchema = z.object({ product_name: z.string().trim().min(2).max(220), name: z.string().trim().min(2).max(220).optional(), description: z.string().max(10000).optional().default(''), price: z.coerce.number().min(0), stock_quantity: z.coerce.number().int().min(0).default(0), stock: z.coerce.number().int().min(0).optional(), category_id: z.coerce.number().int().positive().nullable().optional(), discount_percent: z.coerce.number().min(0).max(100).default(0), image_url: z.string().trim().max(2048).regex(/^https?:\/\/\S+$|^\/[^\s/]\S*$/i, 'រូបភាពត្រូវតែជា URL http(s)').nullable().optional().or(z.literal('')), is_active: z.coerce.boolean().optional().default(true) });
const columns = `p.id AS product_id,p.category_id,p.product_name,p.description,p.price,p.stock_quantity,p.discount_percent,p.image_url,p.sold_count,p.average_rating,p.is_active,p.low_stock_threshold,p.created_at`;
const listQuery = `SELECT ${columns} FROM products p`;

router.get('/', asyncHandler(async (req, res) => {
  const { q, category_id, category, sort = 'newest', page = '1', limit = '24', min_price, max_price, in_stock } = req.query;
  const pageNum = Math.max(1, Number(page) || 1), pageSize = Math.min(100, Math.max(1, Number(limit) || 24));
  const where = ['p.is_active=TRUE']; const params = [];
  if (category_id && /^\d{1,15}$/.test(String(category_id))) { params.push(Number(category_id)); where.push(`p.category_id=$${params.length}`); }
  if (category && typeof category === 'string') { params.push(category.slice(0, 160)); where.push(`p.category_id=(SELECT id FROM categories WHERE slug=$${params.length} AND is_active=TRUE)`); }
  if (q && typeof q === 'string' && q.trim()) { params.push(`%${likeEscape(q.trim().slice(0, 100))}%`); where.push(`(p.product_name ILIKE $${params.length} ESCAPE '\\' OR p.description ILIKE $${params.length} ESCAPE '\\')`); }
  if (min_price !== undefined && Number.isFinite(Number(min_price))) { params.push(Number(min_price)); where.push(`p.price>=$${params.length}`); }
  if (max_price !== undefined && Number.isFinite(Number(max_price))) { params.push(Number(max_price)); where.push(`p.price<=$${params.length}`); }
  if (in_stock === '1' || in_stock === 'true') where.push('p.stock_quantity>0');
  const order = ({ price_asc: 'p.price ASC', price_desc: 'p.price DESC', popular: 'p.sold_count DESC', rating: 'p.average_rating DESC NULLS LAST', newest: 'p.created_at DESC' })[sort] || 'p.created_at DESC';
  const count = await query(`SELECT COUNT(*)::int AS total FROM products p WHERE ${where.join(' AND ')}`, params);
  params.push(pageSize, (pageNum - 1) * pageSize);
  const rows = await query(`${listQuery} WHERE ${where.join(' AND ')} ORDER BY ${order}, p.id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
  res.json({ success: true, data: rows.rows.map(productOut), meta: { page: pageNum, limit: pageSize, total: count.rows[0].total } });
}));

router.get('/best-sellers', asyncHandler(async (req, res) => {
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 8));
  const rows = await query(`${listQuery} WHERE p.is_active=TRUE ORDER BY p.sold_count DESC LIMIT $1`, [limit]);
  sendData(res, rows.rows.map(productOut));
}));
router.get('/:id', asyncHandler(async (req, res) => {
  const result = await query(`${listQuery} WHERE p.id=$1 AND p.is_active=TRUE`, [req.params.id]);
  if (!result.rowCount) throw new AppError(404, 'រកមិនឃើញផលិតផល', 'PRODUCT_NOT_FOUND');
  sendData(res, productOut(result.rows[0]));
}));

router.get('/:id/reviews', asyncHandler(async (req, res) => {
  const r = await query(`SELECT rv.id AS review_id,rv.rating,rv.comment,rv.created_at,u.full_name AS author FROM reviews rv LEFT JOIN users u ON u.id=rv.user_id WHERE rv.product_id=$1 AND rv.status='published' ORDER BY rv.created_at DESC LIMIT 100`, [req.params.id]);
  sendData(res, r.rows.map((x) => ({ ...x, customer: { full_name: x.author } })));
}));

router.post('/', requireAuth, requireSection('products'), asyncHandler(async (req, res) => {
  const p = productSchema.parse({ ...req.body, product_name: req.body.product_name ?? req.body.name, stock_quantity: req.body.stock_quantity ?? req.body.stock });
  const result = await query(`INSERT INTO products(category_id,product_name,description,price,stock_quantity,discount_percent,image_url,is_active) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id AS product_id,*`, [p.category_id ?? null, p.product_name, p.description, p.price, p.stock_quantity, p.discount_percent, p.image_url || null, p.is_active]);
  await audit(req, 'product_created', 'product', result.rows[0].product_id);
  sendData(res, productOut(result.rows[0]), 201);
}));
router.put('/:id', requireAuth, requireSection('products'), asyncHandler(async (req, res) => {
  const p = productSchema.partial().parse(req.body);
  // zod re-applies .default() inside .partial(); only fields the client actually sent may change.
  for (const k of ['description', 'stock_quantity', 'discount_percent', 'is_active']) if (!(k in (req.body ?? {}))) p[k] = undefined;
  const result = await withTransaction(async (c) => {
  const current = await c.query('SELECT * FROM products WHERE id=$1 FOR UPDATE', [req.params.id]);
  if (!current.rowCount) throw new AppError(404, 'រកមិនឃើញផលិតផល');
  const old = current.rows[0];
  const v = { category_id: p.category_id ?? old.category_id, product_name: p.product_name ?? p.name ?? old.product_name, description: p.description ?? old.description, price: p.price ?? old.price, stock_quantity: p.stock_quantity ?? p.stock ?? old.stock_quantity, discount_percent: p.discount_percent ?? old.discount_percent, image_url: p.image_url === undefined ? old.image_url : (p.image_url || null), is_active: p.is_active ?? old.is_active };
  const upd = await c.query(`UPDATE products SET category_id=$1,product_name=$2,description=$3,price=$4,stock_quantity=$5,discount_percent=$6,image_url=$7,is_active=$8,updated_at=NOW() WHERE id=$9 RETURNING id AS product_id,*`, [...Object.values(v), req.params.id]);
  const delta = Number(upd.rows[0].stock_quantity) - Number(old.stock_quantity);
  if (delta !== 0) await c.query(`INSERT INTO stock_movements(product_id,delta,stock_after,reason,note,user_id,user_name) VALUES($1,$2,$3,'adjustment','កែប្រែតាមទម្រង់ផលិតផល',$4,$5)`, [req.params.id, delta, upd.rows[0].stock_quantity, req.user.id, req.user.full_name ?? null]);
  return upd;
});
  await audit(req, 'product_updated', 'product', req.params.id);
  sendData(res, productOut(result.rows[0]));
}));
router.delete('/:id', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const result = await query('UPDATE products SET is_active=FALSE,updated_at=NOW() WHERE id=$1 RETURNING id', [req.params.id]);
  if (!result.rowCount) throw new AppError(404, 'រកមិនឃើញផលិតផល');
  await query('DELETE FROM cart_items WHERE product_id=$1', [req.params.id]);
  await query('DELETE FROM wishlist_items WHERE product_id=$1', [req.params.id]);
  await audit(req, 'product_deleted', 'product', req.params.id);
  sendData(res, { deleted: true });
}));
router.get('/', async (req, res, next) => {
  try {
    const { category, search } = req.query
    const params = []
    const conditions = []

    if (category) {
      params.push(category)
      const idx = params.length
      conditions.push(`(
        c.slug = $${idx}
        OR CAST(c.id AS TEXT) = $${idx}
        OR CAST(p.category_id AS TEXT) = $${idx}
      )`)
    }

    if (search) {
      params.push(`%${search}%`)
      const idx = params.length
      conditions.push(`(p.name ILIKE $${idx} OR COALESCE(p.name_kh, '') ILIKE $${idx})`)
    }

    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''

    const sql = `
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      ${whereSql}
      ORDER BY p.created_at DESC NULLS LAST, p.id DESC
    `

    const { rows } = await pool.query(sql, params)
    res.json({ data: rows, products: rows })
  } catch (err) {
    next(err)
  }
})
export default router;
