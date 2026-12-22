import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireSection } from '../middleware/auth.js';
import { AppError, asyncHandler, idParams, sendData } from '../utils/http.js';
import { changeOrderStatus } from '../utils/orders.js';
import { notify } from '../utils/notify.js';
import { audit } from '../utils/audit.js';
import { trackLimiter } from '../middleware/limiters.js';

const router = Router();
idParams(router, 'id');

const STATUSES = ['processing', 'shipping', 'delivered', 'returned'];
const newTracking = () => `KH-TRK-${randomInt(10_000_000, 100_000_000)}`; // unguessable-ish: not derived from the clock

router.get('/', requireAuth, requireSection('orders'), asyncHandler(async (_req, res) => {
  const r = await query('SELECT id,order_id,tracking_number,courier_name,status,created_at,updated_at FROM shipments ORDER BY created_at DESC LIMIT 500');
  sendData(res, r.rows);
}));

// Public tracking by number: progress only. No order id, name or address.
router.get('/track/:trackingNumber', trackLimiter, asyncHandler(async (req, res) => {
  const r = await query('SELECT tracking_number,courier_name,status,created_at,updated_at FROM shipments WHERE tracking_number=$1', [String(req.params.trackingNumber).slice(0, 80)]);
  if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញ Tracking Number');
  sendData(res, r.rows[0]);
}));

// Creating a shipment moves the order to "shipped".
router.post('/', requireAuth, requireSection('orders'), asyncHandler(async (req, res) => {
  const d = z.object({
    order_id: z.coerce.number({ error: 'Order ID មិនត្រឹមត្រូវ' }).int().positive(),
    courier_name: z.string().trim().min(1).max(120).optional().default('Khmer Handmade Delivery')
  }).parse(req.body);
  const shipment = await withTransaction(async (c) => {
    const o = await c.query('SELECT id,order_status FROM orders WHERE id=$1 FOR UPDATE', [d.order_id]);
    if (!o.rowCount) throw new AppError(404, 'រកមិនឃើញការបញ្ជាទិញ', 'NOT_FOUND');
    if (['cancelled', 'delivered'].includes(o.rows[0].order_status)) throw new AppError(409, 'មិនអាចបង្កើតការដឹកជញ្ជូនសម្រាប់ការបញ្ជាទិញនេះបានទេ', 'INVALID_STATE');
    const r = await c.query('INSERT INTO shipments(order_id,tracking_number,courier_name,status) VALUES($1,$2,$3,$4) RETURNING *', [d.order_id, newTracking(), d.courier_name, 'shipping'])
      .catch((e) => { if (e.code === '23505') throw new AppError(409, 'ការបញ្ជាទិញនេះមានការដឹកជញ្ជូនរួចហើយ', 'DUPLICATE'); throw e; });
    if (o.rows[0].order_status !== 'shipped') {
      if (['pending', 'confirmed'].includes(o.rows[0].order_status)) await changeOrderStatus(c, d.order_id, 'processing');
      await changeOrderStatus(c, d.order_id, 'shipped');
    }
    return r.rows[0];
  });
  await audit(req, 'shipment_created', 'shipment', shipment.id, { order_id: shipment.order_id });
  sendData(res, shipment, 201);
}));

router.put('/:id', requireAuth, requireSection('orders'), asyncHandler(async (req, res) => {
  const { status } = z.object({ status: z.enum(STATUSES, { error: 'ស្ថានភាពដឹកជញ្ជូនមិនត្រឹមត្រូវ' }) }).parse(req.body);
  const shipment = await withTransaction(async (c) => {
    const cur = await c.query('SELECT * FROM shipments WHERE id=$1 FOR UPDATE', [req.params.id]);
    if (!cur.rowCount) throw new AppError(404, 'រកមិនឃើញ Shipment');
    const before = cur.rows[0];
    if (status === 'delivered' && before.status !== 'delivered') await changeOrderStatus(c, before.order_id, 'delivered');
    const r = await c.query('UPDATE shipments SET status=$1,updated_at=NOW() WHERE id=$2 RETURNING *', [status, req.params.id]);
    if (status !== before.status && status !== 'delivered') {
      const o = await c.query('SELECT user_id,order_number FROM orders WHERE id=$1', [before.order_id]);
      await notify(o.rows[0].user_id, { title: `ការដឹកជញ្ជូន ${o.rows[0].order_number}: ${status}`, type: 'shipment', data: { order_id: before.order_id } }, c);
    }
    return r.rows[0];
  });
  await audit(req, 'shipment_updated', 'shipment', req.params.id, { status });
  sendData(res, shipment);
}));

export default router;
