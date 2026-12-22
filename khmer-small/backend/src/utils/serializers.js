import { query } from '../config/db.js';

const n = (v) => (v == null ? null : Number(v));

export const orderItemOut = (i) => ({
  order_item_id: i.order_item_id,
  id: i.product_id ?? i.order_item_id,
  product_id: i.product_id,
  product_name: i.product_name,
  name: i.product_name,
  image_url: i.image_url,
  image: i.image_url,
  quantity: i.quantity,
  qty: i.quantity,
  unit_price: Number(i.unit_price),
  price: Number(i.unit_price),
  line_total: Number(i.line_total)
});

export const ORDER_COLUMNS = `o.id AS order_id,o.order_number,o.user_id,o.guest_name,o.guest_email,o.guest_phone,o.shipping_address,o.shipping_info,
  o.subtotal,o.shipping_cost,o.discount_amount,o.discount_code,o.total_amount,o.payment_method,o.payment_status,o.order_status,o.notes,o.created_at`;

export const orderOut = (o, items = []) => ({
  ...o,
  id: o.order_id,
  status: o.order_status,
  customer: o.guest_name,
  customer_name: o.guest_name,
  subtotal: Number(o.subtotal),
  shipping_cost: Number(o.shipping_cost),
  discount_amount: Number(o.discount_amount ?? 0),
  total_amount: Number(o.total_amount),
  total: Number(o.total_amount),
  items: items.map(orderItemOut)
});

/** Attach items to a list of order rows (one query for all of them). */
export async function hydrateOrders(rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.order_id);
  const items = await query(
    'SELECT order_id,id AS order_item_id,product_id,product_name,image_url,quantity,unit_price,line_total FROM order_items WHERE order_id=ANY($1::bigint[]) ORDER BY id',
    [ids]
  );
  const by = new Map();
  for (const i of items.rows) {
    if (!by.has(String(i.order_id))) by.set(String(i.order_id), []);
    by.get(String(i.order_id)).push(i);
  }
  return rows.map((r) => orderOut(r, by.get(String(r.order_id)) ?? []));
}

export const productOut = (p) => ({
  ...p,
  id: p.product_id,
  name: p.product_name,
  price: Number(p.price),
  discount_percent: Number(p.discount_percent),
  average_rating: n(p.average_rating)
});
