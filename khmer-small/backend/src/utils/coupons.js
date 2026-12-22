import { AppError } from './http.js';
import { toCents } from './money.js';

export const INVALID_COUPON = 'កូដបញ្ចុះតម្លៃមិនត្រឹមត្រូវ ឬផុតកំណត់!';

/** SQL fragment: promotion is active, inside its date window and not used up. */
export const ACTIVE_PROMOTION = `is_active=TRUE
  AND (starts_at IS NULL OR starts_at<=NOW())
  AND (ends_at IS NULL OR ends_at>=NOW())
  AND (usage_limit IS NULL OR used_count<usage_limit)`;

/** Discount in cents for a promotion row (already known to be active) and a subtotal in cents. */
export function couponAmountCents(promo, subtotalCents) {
  const min = toCents(promo.min_order || 0);
  if (subtotalCents < min) throw new AppError(422, `ត្រូវទិញយ៉ាងតិច $${(min / 100).toFixed(2)} ដើម្បីប្រើកូដនេះ`, 'MIN_ORDER');
  let amount = Math.round((subtotalCents * Number(promo.discount_percent)) / 100);
  if (promo.max_discount != null) amount = Math.min(amount, toCents(promo.max_discount));
  return Math.max(0, Math.min(amount, subtotalCents));
}

export const publicCoupon = (p) => ({
  id: p.id,
  discount_id: p.id,
  code: p.code,
  discount_name: p.code,
  type: 'percentage',
  discount_type: 'percentage',
  value: Number(p.discount_percent),
  discount_value: Number(p.discount_percent),
  max_discount: p.max_discount == null ? null : Number(p.max_discount),
  min_order: Number(p.min_order || 0),
  end_date: p.ends_at
});
