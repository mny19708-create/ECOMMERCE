import { Router } from 'express';
import { query } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler, idParams } from '../utils/http.js';

const router = Router();
idParams(router, 'id');
router.use(requireAuth);

const out = (n) => ({ ...n, notification_id: n.id, is_read: !!n.read_at });

router.get('/', asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC, id DESC LIMIT 100', [req.user.id]);
  const unread = await query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id=$1 AND read_at IS NULL', [req.user.id]);
  res.json({ success: true, data: r.rows.map(out), unread_count: unread.rows[0].n });
}));

// Declared before '/:id/read' so "mark-all-read" is never treated as an id.
const markAll = asyncHandler(async (req, res) => {
  await query('UPDATE notifications SET read_at=NOW() WHERE user_id=$1 AND read_at IS NULL', [req.user.id]);
  res.json({ success: true, message: 'បានអានទាំងអស់' });
});
router.post('/mark-all-read', markAll);
router.put('/mark-all-read', markAll);
router.patch('/mark-all-read', markAll);


// The storefront uses PATCH and the admin dashboard service uses PUT for the same action.
const markRead = asyncHandler(async (req, res) => {
  const r = await query('UPDATE notifications SET read_at=COALESCE(read_at,NOW()) WHERE id=$1 AND user_id=$2 RETURNING *', [req.params.id, req.user.id]);
  if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញសារជូនដំណឹង');
  res.json({ success: true, data: out(r.rows[0]) });
});
router.patch('/:id/read', markRead);
router.put('/:id/read', markRead);

router.delete('/:id', asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM notifications WHERE id=$1 AND user_id=$2 RETURNING id', [req.params.id, req.user.id]);
  if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញសារជូនដំណឹង');
  res.json({ success: true, message: 'លុបបានជោគជ័យ' });
}));

export default router;
