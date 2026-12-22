import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { env, appUrl } from '../config/env.js';
import { AppError, asyncHandler, sendData } from '../utils/http.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { hmac, randomToken } from '../utils/crypto.js';
import { sendMail } from '../utils/mailer.js';
import { audit } from '../utils/audit.js';
import { issueTwoFactorCode } from './twofactor.js';

const router = Router();

const email = z.string().trim().toLowerCase().email('អ៊ីមែលមិនត្រឹមត្រូវ').max(255);
const password = z.string().min(8, 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៨ តួអក្សរ').max(72, 'ពាក្យសម្ងាត់វែងពេក (អតិបរមា ៧២ តួអក្សរ)');
const phone = z.string().trim().regex(/^\+?[\d\s-]{6,20}$/, 'លេខទូរស័ព្ទមិនត្រឹមត្រូវ');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email,
  password,
  phone: z.union([phone, z.literal('')]).optional()
});
const loginSchema = z.object({ email, password: z.string().min(1).max(200) });

const publicUser = (u) => ({
  id: u.id, user_id: u.id, name: u.full_name, full_name: u.full_name,
  email: u.email, phone: u.phone, role: u.role,
  ...(u.role === 'staff' ? { permissions: u.permissions ?? [] } : {})
});

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('timing-equalisation-only', env.BCRYPT_ROUNDS);

router.post('/register', asyncHandler(async (req, res) => {
  const data = registerSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(data.password, env.BCRYPT_ROUNDS);
  const result = await query(
    'INSERT INTO users(full_name,email,phone,password_hash) VALUES($1,$2,$3,$4) RETURNING id,full_name,email,phone,role,permissions,token_version',
    [data.name, data.email, data.phone || null, passwordHash]
  );
  const user = result.rows[0];
  res.status(201).json({ success: true, token: signToken(user), user: publicUser(user) });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const data = loginSchema.parse(req.body);
  const result = await query('SELECT id,full_name,email,phone,password_hash,role,permissions,is_active,token_version FROM users WHERE lower(email)=$1', [data.email]);
  const user = result.rows[0];
  const ok = await bcrypt.compare(data.password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !user.is_active || !ok) throw new AppError(401, 'អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ', 'INVALID_CREDENTIALS');

  const needs2fa = env.ADMIN_2FA_REQUIRED && user.role === 'admin';
  const body = { success: true, token: signToken(user, { tfa: !needs2fa }), user: publicUser(user) };
  if (needs2fa) {
    body.requires_2fa = true;
    const code = await issueTwoFactorCode(user);
    if (env.EXPOSE_DEV_CODES) body.dev_code = code;
  }
  if (user.role === 'admin' || user.role === 'staff') await audit({ user, ip: req.ip }, 'login', 'user', user.id);
  res.json(body);
}));

router.get('/me', requireAuth, (req, res) => sendData(res, publicUser(req.user)));

router.put('/me', requireAuth, asyncHandler(async (req, res) => {
  const data = z.object({ name: z.string().trim().min(2).max(160).optional(), phone: z.union([phone, z.literal(''), z.null()]).optional() }).parse(req.body);
  const r = await query(
    'UPDATE users SET full_name=COALESCE($1,full_name),phone=CASE WHEN $2::boolean THEN $3 ELSE phone END,updated_at=NOW() WHERE id=$4 RETURNING id,full_name,email,phone,role',
    [data.name ?? null, data.phone !== undefined, data.phone || null, req.user.id]
  );
  sendData(res, publicUser(r.rows[0]));
}));

// Changing the password bumps token_version, which signs out every other session.
router.put('/password', requireAuth, asyncHandler(async (req, res) => {
  const data = z.object({ current_password: z.string().min(1).max(200), new_password: password }).parse(req.body);
  const current = await query('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
  if (!(await bcrypt.compare(data.current_password, current.rows[0].password_hash))) throw new AppError(422, 'ពាក្យសម្ងាត់បច្ចុប្បន្នមិនត្រឹមត្រូវ', 'WRONG_PASSWORD');
  const hash = await bcrypt.hash(data.new_password, env.BCRYPT_ROUNDS);
  const r = await query('UPDATE users SET password_hash=$1,token_version=token_version+1,updated_at=NOW() WHERE id=$2 RETURNING id,full_name,email,phone,role,token_version', [hash, req.user.id]);
  res.json({ success: true, message: 'ប្តូរពាក្យសម្ងាត់បានជោគជ័យ', token: signToken(r.rows[0], { tfa: req.auth?.tfa !== false }) });
}));

// ---- password reset --------------------------------------------------------
const RESET_TTL_MIN = 30;

router.post('/forgot-password', asyncHandler(async (req, res) => {
  const data = z.object({ email }).parse(req.body);
  // Same answer whether or not the account exists, so emails can't be enumerated.
  const body = { success: true, message: 'ប្រសិនបើអ៊ីមែលនេះមានក្នុងប្រព័ន្ធ យើងបានផ្ញើតំណកំណត់ពាក្យសម្ងាត់ឡើងវិញហើយ' };
  const found = await query('SELECT id,email FROM users WHERE lower(email)=$1 AND is_active=TRUE', [data.email]);
  const user = found.rows[0];
  if (user) {
    const token = randomToken();
    await withTransaction(async (c) => {
      await c.query('DELETE FROM password_resets WHERE user_id=$1 AND used_at IS NULL', [user.id]);
      await c.query(`INSERT INTO password_resets(user_id,token_hash,expires_at) VALUES($1,$2,NOW() + make_interval(mins => $3))`, [user.id, hmac(token), RESET_TTL_MIN]);
    });
    await sendMail({
      to: user.email,
      subject: 'កំណត់ពាក្យសម្ងាត់ឡើងវិញ - Khmer Handmade',
      text: `ចុចតំណនេះដើម្បីកំណត់ពាក្យសម្ងាត់ថ្មី (មានសុពលភាព ${RESET_TTL_MIN} នាទី):\n${appUrl}/reset-password?token=${token}`
    });
    if (env.EXPOSE_DEV_CODES) body.dev_token = token;
  }
  res.json(body);
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  const data = z.object({ token: z.string().min(10).max(200), password }).parse(req.body);
  const hash = await bcrypt.hash(data.password, env.BCRYPT_ROUNDS);
  const done = await withTransaction(async (c) => {
    // Claim the token atomically so it can be used only once, even with concurrent requests.
    const claimed = await c.query(
      'UPDATE password_resets SET used_at=NOW() WHERE token_hash=$1 AND used_at IS NULL AND expires_at>NOW() RETURNING user_id',
      [hmac(data.token)]
    );
    if (!claimed.rowCount) return false;
    await c.query('UPDATE users SET password_hash=$1,token_version=token_version+1,updated_at=NOW() WHERE id=$2', [hash, claimed.rows[0].user_id]);
    return true;
  });
  if (!done) throw new AppError(422, 'តំណកំណត់ពាក្យសម្ងាត់មិនត្រឹមត្រូវ ឬបានផុតកំណត់', 'INVALID_RESET_TOKEN');
  res.json({ success: true, message: 'កំណត់ពាក្យសម្ងាត់ថ្មីបានជោគជ័យ' });
}));

export default router;
