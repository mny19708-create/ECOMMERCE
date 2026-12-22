// Money is calculated in integer cents to avoid floating point drift.
export const toCents = (v) => Math.round(Number(v) * 100);
export const fromCents = (c) => Math.round(c) / 100;
/** Unit price in cents after a percentage discount. */
export const unitCents = (price, discountPercent = 0) =>
  Math.round((toCents(price) * (100 - Number(discountPercent || 0))) / 100);
