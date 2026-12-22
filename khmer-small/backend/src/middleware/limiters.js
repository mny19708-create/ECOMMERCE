import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const make = (opts) => rateLimit({
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.RATE_LIMIT_DISABLED || env.NODE_ENV === 'test',
  handler: (_req, res) => res.status(429).json({ success: false, message: 'សំណើច្រើនពេក សូមព្យាយាមម្តងទៀតពេលក្រោយ', code: 'RATE_LIMITED' }),
  ...opts
});

export const globalLimiter = make({ windowMs: 15 * 60_000, limit: 500 });
export const authLimiter = make({ windowMs: 15 * 60_000, limit: 30 });
export const applyLimiter = make({ windowMs: 15 * 60_000, limit: 60 });   // coupon guessing
export const trackLimiter = make({ windowMs: 15 * 60_000, limit: 60 });   // tracking number guessing
export const contactLimiter = make({ windowMs: 60 * 60_000, limit: 5 });  // contact-form spam
export const chatLimiter = make({ windowMs: 60 * 1000, limit: 60 });       // website/Telegram chat
