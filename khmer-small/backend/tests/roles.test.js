import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { api, resetDb, start, stop, register, makeAdmin, makeStaff, seedProducts, query, ship } from './helpers.js';

let admin, staff, alice;
before(async () => {
  await resetDb(); await start();
  await seedProducts();
  admin = await makeAdmin();
  staff = await makeStaff();
  alice = await register('Alice', 'alice@test.dev');
});
after(stop);

const order = (token, items, extra = {}) => api('POST', '/orders', { token, body: { shipping_info: ship, payment_method: 'cod', items, ...extra } });

describe('staff role', () => {
  test('the database accepts the staff role and register can never create one', async () => {
    const r = await api('POST', '/auth/register', { body: { name: 'Eve', email: 'eve@test.dev', password: 'Password123', role: 'staff' } });
    assert.equal(r.body.user.role, 'customer');
    assert.equal((await query(`SELECT role FROM users WHERE email='eve@test.dev'`)).rows[0].role, 'customer');
  });

  test('staff can run orders: list, view any order, change status', async () => {
    const o = await order(alice.token, [{ id: 1, qty: 1 }]);
    const id = o.body.data.id ?? o.body.data.order_id;
    assert.equal((await api('GET', '/orders', { token: staff })).status, 200);
    assert.equal((await api('GET', `/orders/${id}`, { token: staff })).status, 200);
    assert.equal((await api('PUT', `/orders/${id}/status`, { token: staff, body: { status: 'confirmed' } })).status, 200);
  });

  test('staff can manage products but only admin can delete', async () => {
    const c = await api('POST', '/products', { token: staff, body: { category_id: 1, product_name: 'Bag', price: 5, stock_quantity: 3 } });
    assert.equal(c.status, 201);
    const pid = c.body.data.id ?? c.body.data.product_id;
    assert.equal((await api('PUT', `/products/${pid}`, { token: staff, body: { stock_quantity: 9 } })).status, 200);
    assert.equal((await api('DELETE', `/products/${pid}`, { token: staff })).status, 403);
    assert.equal((await api('DELETE', `/products/${pid}`, { token: admin })).status, 200);
  });

  test('staff can read customers and moderate reviews but not deactivate customers or delete reviews', async () => {
    assert.equal((await api('GET', '/admin/customers', { token: staff })).status, 200);
    assert.equal((await api('GET', '/admin/reviews', { token: staff })).status, 200);
    assert.equal((await api('PUT', `/admin/customers/${alice.id}`, { token: staff, body: { is_active: false } })).status, 403);
    assert.equal((await api('DELETE', '/admin/reviews/1', { token: staff })).status, 403);
  });

  test('staff are blocked from admin-only areas', async () => {
    const calls = [
      ['GET', '/audit-logs'], ['GET', '/admin/audit-logs'], ['GET', '/admin/promotions'],
      ['POST', '/admin/promotions', { code: 'X1234', discount_percent: 10 }],
      ['POST', '/admin/cms', { policy: 'x' }], ['GET', '/admin/staff'],
      ['POST', '/admin/staff', { name: 'Zed', email: 'zed@test.dev', password: 'Password123' }],
      ['POST', '/categories', { category_name: 'New', slug: 'new' }], ['GET', '/admin/2fa/verify']
    ];
    for (const [m, u, body] of calls) {
      const r = await api(m, u, { token: staff, body });
      assert.ok([403, 404, 405].includes(r.status), `${m} ${u} -> ${r.status}`);
      assert.notEqual(r.status, 200, `${m} ${u}`);
    }
  });

  test('customers cannot enter staff areas', async () => {
    for (const u of ['/orders', '/admin/customers', '/admin/products', '/dashboard/stats']) {
      assert.equal((await api('GET', u, { token: alice.token })).status, 403, u);
    }
  });

  test('staff dashboard hides revenue, admin sees it', async () => {
    const s = (await api('GET', '/dashboard/stats', { token: staff })).body.data;
    for (const k of ['total_sales', 'total_revenue', 'paid_revenue', 'revenue_last_7_days']) assert.equal(k in s, false, k);
    assert.ok('total_orders' in s && 'low_stock' in s);
    assert.ok(s.recent_orders.every((o) => !('total' in o)));
    const a = (await api('GET', '/dashboard/stats', { token: admin })).body.data;
    assert.ok('total_revenue' in a && a.revenue_last_7_days.length === 7);
  });

  test('staff can confirm a payment like an admin; customers cannot', async () => {
    const o = await order(alice.token, [{ id: 1, qty: 1 }], { payment_method: 'khqr' });
    const oid = o.body.data.id ?? o.body.data.order_id;
    const pid = (await query('SELECT id FROM payments WHERE order_id=$1', [oid])).rows[0].id;
    assert.equal((await api('POST', `/payments/${pid}/confirm`, { token: alice.token })).status, 403);
    assert.equal((await api('POST', `/payments/${pid}/confirm`, { token: staff })).status, 200);
  });
});

describe('staff accounts managed by admin', () => {
  let sid;
  test('admin creates, lists and updates staff; duplicate email is 409', async () => {
    const c = await api('POST', '/admin/staff', { token: admin, body: { name: 'Sokha', email: 'sokha@test.dev', password: 'Password123' } });
    assert.equal(c.status, 201);
    assert.equal(c.body.data.role, 'staff');
    assert.equal('password_hash' in c.body.data, false);
    sid = c.body.data.id;
    assert.equal((await api('POST', '/admin/staff', { token: admin, body: { name: 'Sokha', email: 'sokha@test.dev', password: 'Password123' } })).status, 409);
    const l = await api('GET', '/admin/staff', { token: admin });
    assert.ok(l.body.data.some((u) => u.email === 'sokha@test.dev') && l.body.data.every((u) => u.role === 'staff'));
    assert.equal((await api('PUT', `/admin/staff/${sid}`, { token: admin, body: { name: 'Sokha K.' } })).body.data.full_name, 'Sokha K.');
  });

  test('the new staff can log in; deactivating revokes the old token and blocks login', async () => {
    const login = await api('POST', '/auth/login', { body: { email: 'sokha@test.dev', password: 'Password123' } });
    assert.equal(login.body.user.role, 'staff');
    assert.ok(login.body.user.permissions.includes('orders'));
    const tok = login.body.token;
    assert.equal((await api('GET', '/orders', { token: tok })).status, 200);
    const changed = await api('PUT', `/admin/staff/${sid}`, { token: admin, body: { permissions: ['dashboard'] } });
    assert.deepEqual(changed.body.data.permissions, ['dashboard']);
    assert.equal((await api('GET', '/orders', { token: tok })).status, 403);
    assert.equal((await api('GET', '/dashboard/stats', { token: tok })).status, 200);
    assert.equal((await api('PUT', `/admin/staff/${sid}`, { token: admin, body: { is_active: false } })).status, 200);
    assert.equal((await api('GET', '/orders', { token: tok })).status, 401);
    assert.notEqual((await api('POST', '/auth/login', { body: { email: 'sokha@test.dev', password: 'Password123' } })).status, 200);
  });

  test('the staff endpoints never touch admins or customers', async () => {
    const me = (await query(`SELECT id FROM users WHERE email='admin@test.dev'`)).rows[0].id;
    assert.equal((await api('PUT', `/admin/staff/${me}`, { token: admin, body: { is_active: false } })).status, 404);
    assert.equal((await api('PUT', `/admin/staff/${alice.id}`, { token: admin, body: { password: 'Password123' } })).status, 404);
    assert.equal((await api('PUT', `/admin/customers/${me}`, { token: admin, body: { is_active: false } })).status, 422); // self
    const other = (await query(`INSERT INTO users(full_name,email,password_hash,role) VALUES('Admin2','admin2@test.dev','x','admin') RETURNING id`)).rows[0].id;
    assert.equal((await api('PUT', `/admin/customers/${other}`, { token: admin, body: { is_active: false } })).status, 404); // customers endpoint cannot lock an admin
  });

  describe('system settings', () => {
    test('store details and enabled payment methods are persisted and enforced at checkout', async () => {
      const store = { name: 'Test Store', phone: '012345678', email: 'shop@test.dev', address: 'Phnom Penh' };
      assert.equal((await api('PUT', '/admin/settings/store', { token: admin, body: store })).status, 200);
      assert.deepEqual((await api('GET', '/settings/public')).body.data.store_info, store);

      const payments = { cod: false, khqr: true };
      assert.equal((await api('PUT', '/admin/settings/payments', { token: admin, body: payments })).status, 200);
      assert.deepEqual((await api('GET', '/settings/public')).body.data.payment_methods, payments);
      assert.equal((await order(alice.token, [{ id: 1, qty: 1 }], { payment_method: 'cod' })).status, 422);
      assert.equal((await order(alice.token, [{ id: 1, qty: 1 }], { payment_method: 'khqr' })).status, 201);
      assert.equal((await api('PUT', '/admin/settings/payments', { token: admin, body: { cod: false, khqr: false } })).status, 422);
    });
  });
});
