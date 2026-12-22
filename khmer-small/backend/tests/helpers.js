// Test helpers. Refuses to run against anything but a disposable TEST_DATABASE_URL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.NODE_ENV !== 'test') throw new Error('Tests must run with NODE_ENV=test (use `npm test`).');
const url = process.env.TEST_DATABASE_URL;
if (!url || !/test/i.test(new URL(url).pathname)) throw new Error('Set TEST_DATABASE_URL to a disposable database whose name contains "test". It is wiped on every run.');
process.env.DATABASE_URL = url;
process.env.JWT_SECRET ||= 'test_secret_test_secret_test_secret_1234';
process.env.CLIENT_URL ||= 'http://localhost:5173';
process.env.BCRYPT_ROUNDS = '4';
process.env.PAYMENT_WEBHOOK_SECRET = 'hook_secret_for_tests_only_1234';

const { default: app } = await import('../src/app.js');
const { pool, query } = await import('../src/config/db.js');
const bcrypt = (await import('bcryptjs')).default;

const here = path.dirname(fileURLToPath(import.meta.url));
export { query, pool };

export async function resetDb() {
  await pool.query(fs.readFileSync(path.join(here, '../database/schema.sql'), 'utf8'));
  await pool.query(`TRUNCATE users,categories,products,promotions,orders,payments,shipments,reviews,notifications,audit_logs,cms_content,contact_messages RESTART IDENTITY CASCADE`);
}

let server, base;
export async function start() {
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
}
export async function stop() { await new Promise((r) => server.close(r)); await pool.end(); }

export async function api(method, url, { token, body, headers = {} } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let json = null; try { json = await res.json(); } catch { /* empty */ }
  return { status: res.status, body: json };
}

export async function register(name, email) {
  const r = await api('POST', '/auth/register', { body: { name, email, password: 'Password123' } });
  return { token: r.body.token, id: r.body.user.id };
}
export async function makeAdmin() {
  const hash = await bcrypt.hash('AdminPass123', 4);
  await query(`INSERT INTO users(full_name,email,password_hash,role) VALUES('Admin','admin@test.dev',$1,'admin') ON CONFLICT(email) DO UPDATE SET role='admin'`, [hash]);
  const r = await api('POST', '/auth/login', { body: { email: 'admin@test.dev', password: 'AdminPass123' } });
  return r.body.token;
}
export async function makeStaff(email = 'staff@test.dev') {
  const hash = await bcrypt.hash('StaffPass123', 4);
  await query(`INSERT INTO users(full_name,email,password_hash,role) VALUES('Staff',$1,$2,'staff') ON CONFLICT(email) DO UPDATE SET role='staff'`, [email, hash]);
  const r = await api('POST', '/auth/login', { body: { email, password: 'StaffPass123' } });
  return r.body.token;
}
export async function seedProducts() {
  await query(`INSERT INTO categories(category_name,slug) VALUES('Crafts','crafts')`);
  await query(`INSERT INTO products(category_id,product_name,description,price,stock_quantity,discount_percent) VALUES
    (1,'Krama','Handmade',10,5,0),(1,'Scarf','Silk',20,10,10)`);
}
export const ship = { name: 'Sok', phone: '012345678', address: 'Phnom Penh' };
