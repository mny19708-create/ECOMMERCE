import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { AppError, asyncHandler } from '../utils/http.js';

const USER_COLUMNS = 'id, full_name, email, phone, role, permissions, is_active, token_version';

export const signToken = (user, { tfa = true } = {}) =>
  jwt.sign({ sub: String(user.id), tv: user.token_version ?? 0, tfa }, env.JWT_SECRET, { algorithm: 'HS256', expiresIn: env.JWT_EXPIRES_IN });

/** Returns { user, tfa } for a valid token, otherwise null. Tokens issued before a password change are rejected. */
async function userFromHeader(header) {
  if (!header?.startsWith('Bearer ')) return null;
  let payload;
  try {
    payload = jwt.verify(header.slice(7), env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return { invalid: true };
  }
  const result = await query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [payload.sub]);
  const user = result.rows[0];
  if (!user) return { inactive: true };
  if (!user.is_active) return { inactive: true };
  if ((payload.tv ?? 0) !== user.token_version) return { invalid: true };
  return { user, tfa: payload.tfa !== false };
}

/** Attach req.user when a valid token is present; anything else is treated as a guest. */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const r = await userFromHeader(req.headers.authorization);
  if (r?.user) {
    req.user = r.user;
    req.auth = { tfa: r.tfa };
  }
  next();
});

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const r = await userFromHeader(req.headers.authorization);
  if (!r) throw new AppError(401, 'សូមចូលគណនីជាមុនសិន', 'UNAUTHORIZED');
  if (r.invalid) throw new AppError(401, 'Session មិនត្រឹមត្រូវ ឬផុតកំណត់', 'INVALID_TOKEN');
  if (r.inactive) throw new AppError(401, 'គណនីមិនអាចប្រើបាន', 'USER_INACTIVE');
  req.user = r.user;
  req.auth = { tfa: r.tfa };
  next();
});

/** Role check. When ADMIN_2FA_REQUIRED=true, admins must also have passed the 2FA step. */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new AppError(403, 'អ្នកមិនមានសិទ្ធិប្រើមុខងារនេះទេ', 'FORBIDDEN'));
  if (env.ADMIN_2FA_REQUIRED && req.user.role === 'admin' && !req.auth?.tfa) {
    return next(new AppError(403, 'សូមផ្ទៀងផ្ទាត់កូដ 2FA ជាមុនសិន', '2FA_REQUIRED'));
  }
  next();
};

/** Roles: customer (shop), staff (day-to-day back office), admin (everything). */
export const STAFF_ROLES = ['admin', 'staff'];
export const isAdmin = (user) => user?.role === 'admin';
export const isStaff = (user) => STAFF_ROLES.includes(user?.role);
export const STAFF_SECTIONS = ['dashboard', 'products', 'categories', 'orders', 'customers', 'reviews', 'promotions', 'cms'];
export const hasPermission = (user, section) =>
  user?.role === 'admin' || (user?.role === 'staff' && Array.isArray(user.permissions) && user.permissions.includes(section));
export const requireSection = (section) => (req, _res, next) => {
  if (!isStaff(req.user)) return next(new AppError(403, 'អ្នកមិនមានសិទ្ធិប្រើមុខងារនេះទេ', 'FORBIDDEN'));
  if (env.ADMIN_2FA_REQUIRED && req.user.role === 'admin' && !req.auth?.tfa) {
    return next(new AppError(403, 'សូមផ្ទៀងផ្ទាត់កូដ 2FA ជាមុនសិន', '2FA_REQUIRED'));
  }
  if (!hasPermission(req.user, section)) return next(new AppError(403, 'អ្នកមិនមានសិទ្ធិប្រើផ្នែកនេះទេ', 'FORBIDDEN'));
  next();
};
/** admin or staff */
export const requireStaff = requireRole(...STAFF_ROLES);
/** admin only */
export const requireAdmin = requireRole('admin');
