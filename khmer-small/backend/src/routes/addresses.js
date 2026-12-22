import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler, idParams, sendData } from '../utils/http.js';

const router = Router();
idParams(router, 'id');
router.use(requireAuth);

const MAX_ADDRESSES = 10;
const COLUMNS = 'id AS address_id,recipient_name,phone,province_city,khan_district,sangkat_commune,detailed_address,is_default';

// The clients send several aliases for the same field (recipient/name, province/city, detail/street ...).
const str = (min, max) => z.string().trim().min(min).max(max).optional();
const base = z.object({
  recipient_name: str(2, 160), recipient: str(2, 160), name: str(2, 160),
  phone: z.string().trim().min(6).max(40),
  province_city: str(2, 120), province: str(2, 120), city: str(2, 120),
  khan_district: str(0, 120), district: str(0, 120),
  sangkat_commune: str(0, 120), commune: str(0, 120),
  detailed_address: str(3, 1000), detail: str(3, 1000), street: str(3, 1000),
  // "false"/"0" strings must not become true (Boolean("false") === true)
  is_default: z.preprocess((v) => (v === 'false' || v === '0' ? false : v), z.coerce.boolean()).optional()
});

// POST needs every required field; PUT only changes the fields present in the body (no defaults are applied).
const createSchema = base.superRefine((d, ctx) => {
  const need = (value, path, message) => { if (value === undefined) ctx.addIssue({ code: 'custom', path: [path], message }); };
  need(d.recipient_name ?? d.recipient ?? d.name, 'recipient_name', 'សូមបញ្ចូលឈ្មោះអ្នកទទួល');
  need(d.province_city ?? d.province ?? d.city, 'province_city', 'សូមជ្រើសរើសខេត្ត/រាជធានី');
  need(d.detailed_address ?? d.detail ?? d.street, 'detailed_address', 'សូមបញ្ចូលអាសយដ្ឋានលម្អិត');
});
const updateSchema = base.partial();

const pick = (...values) => values.find((v) => v !== undefined);
const fields = (d) => ({
  recipient: pick(d.recipient_name, d.recipient, d.name),
  phone: d.phone,
  province: pick(d.province_city, d.province, d.city),
  district: pick(d.khan_district, d.district),
  commune: pick(d.sangkat_commune, d.commune),
  detail: pick(d.detailed_address, d.detail, d.street)
});

// Serialise address changes per user so two requests cannot both become the default.
const lockUser = (c, userId) => c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [userId]);

router.get('/', asyncHandler(async (req, res) => {
  const r = await query(`SELECT ${COLUMNS} FROM addresses WHERE user_id=$1 ORDER BY is_default DESC,id DESC`, [req.user.id]);
  sendData(res, r.rows);
}));

router.post('/', asyncHandler(async (req, res) => {
  const d = createSchema.parse(req.body);
  const f = fields(d);
  const row = await withTransaction(async (c) => {
    await lockUser(c, req.user.id);
    const count = Number((await c.query('SELECT COUNT(*) FROM addresses WHERE user_id=$1', [req.user.id])).rows[0].count);
    if (count >= MAX_ADDRESSES) throw new AppError(422, `អាចរក្សាទុកអាសយដ្ឋានបានអតិបរមា ${MAX_ADDRESSES}`, 'ADDRESS_LIMIT');
    const makeDefault = d.is_default === true || count === 0; // the first address is always the default
    if (makeDefault) await c.query('UPDATE addresses SET is_default=FALSE WHERE user_id=$1', [req.user.id]);
    const r = await c.query(
      `INSERT INTO addresses(user_id,recipient_name,phone,province_city,khan_district,sangkat_commune,detailed_address,is_default)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${COLUMNS}`,
      [req.user.id, f.recipient, f.phone, f.province, f.district ?? '', f.commune ?? '', f.detail, makeDefault]);
    return r.rows[0];
  });
  sendData(res, row, 201);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const d = updateSchema.parse(req.body ?? {});
  const f = fields(d);
  const row = await withTransaction(async (c) => {
    await lockUser(c, req.user.id);
    const cur = (await c.query('SELECT * FROM addresses WHERE id=$1 AND user_id=$2 FOR UPDATE', [req.params.id, req.user.id])).rows[0];
    if (!cur) throw new AppError(404, 'រកមិនឃើញអាសយដ្ឋាន');
    // A default can only be moved by making another address the default (is_default:false on the current default is ignored).
    const makeDefault = d.is_default === true || cur.is_default;
    if (d.is_default === true) await c.query('UPDATE addresses SET is_default=FALSE WHERE user_id=$1', [req.user.id]);
    const r = await c.query(
      `UPDATE addresses SET recipient_name=$1,phone=$2,province_city=$3,khan_district=$4,sangkat_commune=$5,detailed_address=$6,is_default=$7
       WHERE id=$8 AND user_id=$9 RETURNING ${COLUMNS}`,
      [f.recipient ?? cur.recipient_name, f.phone ?? cur.phone, f.province ?? cur.province_city, f.district ?? cur.khan_district,
        f.commune ?? cur.sangkat_commune, f.detail ?? cur.detailed_address, makeDefault, req.params.id, req.user.id]);
    return r.rows[0];
  });
  sendData(res, row);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  await withTransaction(async (c) => {
    await lockUser(c, req.user.id);
    const r = await c.query('DELETE FROM addresses WHERE id=$1 AND user_id=$2 RETURNING is_default', [req.params.id, req.user.id]);
    if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញអាសយដ្ឋាន');
    // deleting the default promotes the newest remaining address so the user always has one
    if (r.rows[0].is_default) {
      await c.query('UPDATE addresses SET is_default=TRUE WHERE id=(SELECT id FROM addresses WHERE user_id=$1 ORDER BY id DESC LIMIT 1)', [req.user.id]);
    }
  });
  sendData(res, { deleted: true });
}));

export default router;
