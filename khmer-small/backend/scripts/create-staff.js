import bcrypt from 'bcryptjs';
import { query, pool } from '../src/config/db.js';
import { env } from '../src/config/env.js';
const [name, email, password] = process.argv.slice(2);
if (!name || !email || !password || password.length < 8) { console.error('Usage: npm run staff:create -- "Staff Name" staff@example.com "StrongPassword123"'); process.exit(1); }
try {
  const hash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  // Never downgrade an existing admin: the conflict update only touches rows that are already staff/customer.
  const r = await query(
    `INSERT INTO users(full_name,email,password_hash,role) VALUES($1,$2,$3,'staff')
     ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name,password_hash=EXCLUDED.password_hash,role='staff',is_active=TRUE,token_version=users.token_version+1
     WHERE users.role<>'admin' RETURNING id,full_name,email,role`, [name, email.toLowerCase(), hash]);
  if (!r.rowCount) console.error('That email belongs to an admin account; nothing changed.');
  else console.log('Staff account ready:', r.rows[0]);
} catch (e) { console.error('Could not create staff:', e.message); process.exitCode = 1; } finally { await pool.end(); }
