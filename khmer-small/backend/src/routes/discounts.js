import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { AppError, asyncHandler, sendData } from '../utils/http.js';
import { ACTIVE_PROMOTION, INVALID_COUPON, couponAmountCents, publicCoupon } from '../utils/coupons.js';
import { toCents } from '../utils/money.js';
import { applyLimiter } from '../middleware/limiters.js';

const router = Router();

// ទម្រង់សាធារណៈ៖ រក្សា shape ចាស់ពី publicCoupon() ហើយបន្ថែម field ដែលទំព័រផលិតផលត្រូវការ
const toPublic = (row) => ({
  ...publicCoupon(row),
  id: row.id,
  code: row.code,
  discount_percent: Number(row.discount_percent),
  min_order: Number(row.min_order || 0),
  max_discount: row.max_discount == null ? null : Number(row.max_discount),
  usage_limit: row.usage_limit == null ? null : Number(row.usage_limit),
  used_count: Number(row.used_count || 0),
  starts_at: row.starts_at,
  ends_at: row.ends_at,
  is_active: row.is_active,
  apply_to: row.apply_to || 'all',
  product_ids: (row.product_ids || []).map(Number)
});

// Active promotions (home page banner / ទំព័រផលិតផល) — រួមទាំង product_ids
const activeList = asyncHandler(async (_req, res) => {
  const r = await query(
    `SELECT promotions.*,
            COALESCE(
              (SELECT array_agg(pp.product_id::int)
                 FROM promotion_products pp
                WHERE pp.promotion_id = promotions.id),
              '{}'
            ) AS product_ids
       FROM promotions
      WHERE ${ACTIVE_PROMOTION}
      ORDER BY created_at DESC`
  );
  sendData(res, r.rows.map(toPublic));
});
router.get('/discounts/active', activeList);
router.get('/discounts', activeList);

// Preview only: POST /orders recomputes everything on the server.
router.post('/discounts/apply', applyLimiter, asyncHandler(async (req, res) => {
  const d = z.object({
    code: z.string().trim().min(1, 'សូមបញ្ចូលកូដបញ្ចុះតម្លៃ').max(50),
    subtotal: z.coerce.number({ error: 'សរុបមិនត្រឹមត្រូវ' }).min(0).max(100_000_000)
  }).parse(req.body);
  const r = await query(`SELECT * FROM promotions WHERE lower(code)=lower($1) AND ${ACTIVE_PROMOTION}`, [d.code]);
  if (!r.rowCount) throw new AppError(422, INVALID_COUPON, 'INVALID_COUPON');
  couponAmountCents(r.rows[0], toCents(d.subtotal)); // throws a helpful message when min_order isn't met
  sendData(res, publicCoupon(r.rows[0]));
}));

export default router;