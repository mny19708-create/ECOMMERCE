import { AppError } from './http.js';
import { notify, notifyAdmins } from './notify.js';

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

// Allowed moves. delivered / cancelled are final.
const TRANSITIONS = {
  pending: ['confirmed', 'processing', 'cancelled'],
  confirmed: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
};

const STATUS_KM = {
  confirmed: 'ត្រូវបានបញ្ជាក់',
  processing: 'កំពុងរៀបចំ',
  shipped: 'កំពុងដឹកជញ្ជូន',
  delivered: 'ដឹកដល់ដៃរួចរាល់',
  cancelled: 'ត្រូវបានលុបចោល'
};

/** Keep orders.payment_status and payments.payment_status in sync (optionally only when currently in `onlyFrom`). */
export async function setPaymentStatus(client, orderId, status, onlyFrom = null) {
  const cond = onlyFrom ? 'AND payment_status=ANY($3::text[])' : '';
  const params = onlyFrom ? [orderId, status, onlyFrom] : [orderId, status];
  const paidAt = status === 'paid' ? ',paid_at=COALESCE(paid_at,NOW())' : '';
  await client.query(`UPDATE payments SET payment_status=$2${paidAt},updated_at=NOW() WHERE order_id=$1 ${cond}`, params);
  await client.query(`UPDATE orders SET payment_status=$2,updated_at=NOW() WHERE id=$1 ${cond}`, params);
}

/**
 * Move an order to `newStatus` inside the caller's transaction (`client`), with side effects:
 *  - cancelled: stock is returned, the coupon use is released, an unpaid payment becomes `failed`
 *  - delivered: a pending cash-on-delivery payment becomes `paid`
 * The order row is locked, so concurrent status changes cannot interleave.
 */
export async function changeOrderStatus(client, orderId, newStatus) {
  const found = await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
  const order = found.rows[0];
  if (!order) throw new AppError(404, 'រកមិនឃើញការបញ្ជាទិញ', 'NOT_FOUND');
  if (order.order_status === newStatus) return { order, changed: false };
  if (!TRANSITIONS[order.order_status]?.includes(newStatus)) {
    throw new AppError(422, `មិនអាចប្តូរស្ថានភាពពី "${order.order_status}" ទៅ "${newStatus}" បានទេ`, 'INVALID_TRANSITION');
  }

  if (newStatus === 'cancelled') {
    const lines = await client.query('SELECT product_id,quantity FROM order_items WHERE order_id=$1 AND product_id IS NOT NULL ORDER BY product_id', [orderId]);
    for (const l of lines.rows) {
      await client.query('UPDATE products SET stock_quantity=stock_quantity+$1,sold_count=GREATEST(0,sold_count-$1),updated_at=NOW() WHERE id=$2', [l.quantity, l.product_id]);
    }
    if (order.discount_code) {
      await client.query('UPDATE promotions SET used_count=GREATEST(0,used_count-1) WHERE lower(code)=lower($1)', [order.discount_code]);
    }
    await setPaymentStatus(client, orderId, 'failed', ['pending']);
  }
  if (newStatus === 'delivered') {
    await setPaymentStatus(client, orderId, 'paid', ['pending']);
  }

  const updated = await client.query('UPDATE orders SET order_status=$2,updated_at=NOW() WHERE id=$1 RETURNING *', [orderId, newStatus]);
  const row = updated.rows[0];
  await notify(row.user_id, { title: `ការបញ្ជាទិញ ${row.order_number} ${STATUS_KM[newStatus] ?? newStatus}`, type: 'order', data: { order_id: row.id, status: newStatus } }, client);

  if (newStatus === 'cancelled') {
    const paid = await client.query(`SELECT 1 FROM payments WHERE order_id=$1 AND payment_status='paid'`, [orderId]);
    if (paid.rowCount) {
      await notifyAdmins({ title: `ត្រូវសងប្រាក់វិញ: ${row.order_number}`, message: 'ការបញ្ជាទិញដែលបានបង់ប្រាក់រួច ត្រូវបានលុបចោល', type: 'refund', data: { order_id: row.id } }, client);
    }
  }
  return { order: row, changed: true };
}
