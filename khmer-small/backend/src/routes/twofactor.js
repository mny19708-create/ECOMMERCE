import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/http.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { hmac, safeEqual, sixDigitCode } from '../utils/crypto.js';
import { sendMail } from '../utils/mailer.js';
import { audit } from '../utils/audit.js';

const TTL_MIN = 10;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_S = 30;

export async function issueTwoFactorCode(user) {
  const code = sixDigitCode();
  await withTransaction(async (c) => {
    await c.query('DELETE FROM two_factor_codes WHERE user_id=$1', [user.id]);
    await c.query(`INSERT INTO two_factor_codes(user_id,code_hash,expires_at) VALUES($1,$2,NOW() + make_interval(mins => $3))`, [user.id, hmac(`${user.id}:${code}`), TTL_MIN]);
  });
  await sendMail({ to: user.email, subject: 'កូដផ្ទៀងផ្ទាត់ Admin - Khmer Handmade', text: `កូដរបស់អ្នកគឺ ${code} (មានសុពលភាព ${TTL_MIN} នាទី)។` });
  return code;
}

const router = Router();
// Mounted at /api/admin/2fa BEFORE the admin router, because this is what lets an admin become fully authorised.
router.use(requireAuth, (req, _res, next) => (req.user.role === 'admin' ? next() : next(new AppError(403, 'អ្នកមិនមានសិទ្ធិប្រើមុខងារនេះទេ', 'FORBIDDEN'))));

router.post('/verify', asyncHandler(async (req, res) => {
  const { code } = z.object({ code: z.string().trim().regex(/^\d{6}$/, 'កូដត្រូវមាន ៦ ខ្ទង់') }).parse(req.body);
  const user = req.user;
  // Count the attempt atomically BEFORE comparing, so parallel guesses can't exceed the limit.
  const attempt = await query(
    `UPDATE two_factor_codes SET attempts=attempts+1 WHERE user_id=$1 AND expires_at>NOW() AND attempts<$2 RETURNING code_hash`,
    [user.id, MAX_ATTEMPTS]
  );
  if (!attempt.rowCount) throw new AppError(429, 'កូដផុតកំណត់ ឬព្យាយាមច្រើនពេក សូមស្នើកូដថ្មី', 'TOO_MANY_ATTEMPTS');
  if (!safeEqual(attempt.rows[0].code_hash, hmac(`${user.id}:${code}`))) throw new AppError(422, 'កូដផ្ទៀងផ្ទាត់មិនត្រឹមត្រូវ ឬបានផុតកំណត់!', 'INVALID_CODE');
  await query('DELETE FROM two_factor_codes WHERE user_id=$1', [user.id]);
  await audit(req, '2fa_verified', 'user', user.id);
  res.json({ success: true, message: 'ការផ្ទៀងផ្ទាត់ជោគជ័យ', token: signToken(user, { tfa: true }) });
}));

router.post('/resend', asyncHandler(async (req, res) => {
  const recent = await query(`SELECT 1 FROM two_factor_codes WHERE user_id=$1 AND created_at > NOW() - make_interval(secs => $2)`, [req.user.id, RESEND_COOLDOWN_S]);
  if (recent.rowCount) throw new AppError(429, `សូមរង់ចាំ ${RESEND_COOLDOWN_S} វិនាទី មុនស្នើកូដថ្មី`, 'COOLDOWN');
  const code = await issueTwoFactorCode(req.user);
  res.json({ success: true, message: 'កូដថ្មីត្រូវបានផ្ញើជូនរួចរាល់ហើយ', ...(env.EXPOSE_DEV_CODES && { dev_code: code }) });
}));

export default router;
