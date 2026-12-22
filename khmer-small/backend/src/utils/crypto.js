import crypto from 'node:crypto';
import { env } from '../config/env.js';

/** Keyed hash for one-time secrets stored in the database (reset tokens, 2FA codes). */
export const hmac = (value) => crypto.createHmac('sha256', env.JWT_SECRET).update(String(value)).digest('hex');
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
export const sixDigitCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
