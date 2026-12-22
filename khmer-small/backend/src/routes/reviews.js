import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler, sendData } from '../utils/http.js';

const router = Router();

/** Recompute a product's cached rating from its published reviews. */
export async function refreshProductRating(client, productId) {
  await client.query(
    `UPDATE products SET
       review_count=(SELECT COUNT(*)::int FROM reviews WHERE product_id=$1 AND status='published'),
       average_rating=(SELECT ROUND(AVG(rating)::numeric,2) FROM reviews WHERE product_id=$1 AND status='published')
     WHERE id=$1`,
    [productId]
  );
}

// Public: published reviews (?featured=1 -> best rated ones for the home page)
router.get('/reviews', asyncHandler(async (req, res) => {
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 6));
  const featured = req.query.featured === '1' || req.query.featured === 'true';
  const r = await query(
    `SELECT rv.id AS review_id,rv.rating,rv.comment,rv.created_at,u.full_name AS author,p.product_name
     FROM reviews rv LEFT JOIN users u ON u.id=rv.user_id JOIN products p ON p.id=rv.product_id
     WHERE rv.status='published' ${featured ? "AND rv.rating>=4 AND rv.comment<>''" : ''}
     ORDER BY ${featured ? 'rv.rating DESC,' : ''} rv.created_at DESC LIMIT $1`,
    [limit]
  );
  sendData(res, r.rows.map((x) => ({ ...x, customer: { full_name: x.author }, product: { product_name: x.product_name } })));
}));

const createSchema = z.object({
  product_id: z.coerce.number({ error: 'សូមជ្រើសរើសផលិតផល' }).int().positive(),
  rating: z.coerce.number({ error: 'សូមដាក់ពិន្ទុ' }).int().min(1, 'ពិន្ទុ ១-៥').max(5, 'ពិន្ទុ ១-៥'),
  comment: z.string().trim().max(2000, 'មតិយោបល់វែងពេក').optional().default('')
});

// Submit a review (once per product) only after the customer received the product.
router.post('/reviews', requireAuth, asyncHandler(async (req, res) => {
  const d = createSchema.parse(req.body);

  const bought = await query(
    `SELECT 1 FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.user_id=$1 AND oi.product_id=$2 AND o.order_status='delivered' LIMIT 1`,
    [req.user.id, d.product_id]
  );
  if (!bought.rowCount) {
    throw new AppError(403, 'អ្នកអាចវាយតម្លៃបានតែផលិតផលដែលអ្នកបានទទួលរួចប៉ុណ្ណោះ', 'NOT_PURCHASED');
  }

  const r = await query(
    `INSERT INTO reviews(user_id,product_id,rating,comment,status) VALUES($1,$2,$3,$4,'pending') RETURNING id AS review_id,rating,comment,status,created_at`,
    [req.user.id, d.product_id, d.rating, d.comment]
  ).catch((e) => {
    if (e.code === '23505') throw new AppError(409, 'អ្នកបានវាយតម្លៃផលិតផលនេះរួចហើយ', 'DUPLICATE');
    throw e;
  });

  res.status(201).json({
    success: true,
    message: 'អរគុណ! មតិរបស់អ្នកកំពុងរង់ចាំការពិនិត្យ',
    data: r.rows[0]
  });
}));

export default router;