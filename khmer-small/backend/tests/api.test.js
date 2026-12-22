import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { api, resetDb, start, stop, register, makeAdmin, seedProducts, query, ship } from './helpers.js';

let admin, alice, bob;
before(async () => {
  await resetDb(); await start();
  await seedProducts();
  admin = await makeAdmin();
  alice = await register('Alice', 'alice@test.dev');
  bob = await register('Bob', 'bob@test.dev');
});
after(stop);

const order = (token, items, extra = {}) => api('POST', '/orders', { token, body: { shipping_info: ship, payment_method: 'cod', items, ...extra } });

describe('input validation', () => {
  test('non-numeric ids return 404, not 500', async () => {
    for (const p of ['/products/abc', '/orders/abc', '/products/0']) {
      const r = await api('GET', p, { token: alice.token });
      assert.equal(r.status, 404, p);
    }
  });
  test('javascript: image URL is rejected', async () => {
    const r = await api('POST', '/products', { token: admin, body: { category_id: 1, product_name: 'X', price: 1, stock_quantity: 1, image_url: 'javascript:alert(1)' } });
    assert.equal(r.status, 400);
  });
  test('search treats % literally', async () => {
    const r = await api('GET', '/products?q=%25');
    assert.equal(r.body.data.length, 0);
  });
  test('register ignores role field', async () => {
    const r = await api('POST', '/auth/register', { body: { name: 'Eve', email: 'eve@test.dev', password: 'Password123', role: 'admin' } });
    assert.equal(r.body.user.role, 'customer');
  });
  test('PUT with only price keeps other fields', async () => {
    const before = (await api('GET', '/products/2')).body.data;
    const r = await api('PUT', '/products/2', { token: admin, body: { price: 25 } });
    assert.equal(r.status, 200);
    const after = (await api('GET', '/products/2')).body.data;
    assert.equal(after.price, 25);
    assert.equal(after.stock_quantity, before.stock_quantity);
    assert.equal(after.discount_percent, before.discount_percent);
    assert.equal(after.description, before.description);
    await api('PUT', '/products/2', { token: admin, body: { price: 20 } });
  });
});

describe('authorisation', () => {
  test('customer cannot reach admin routes', async () => {
    assert.equal((await api('GET', '/admin/customers', { token: alice.token })).status, 403);
    assert.equal((await api('GET', '/dashboard/stats', { token: alice.token })).status, 403);
    assert.equal((await api('GET', '/audit-logs')).status, 401);
  });
  test('customer cannot read another customer\'s order', async () => {
    const o = await order(alice.token, [{ id: 1, qty: 1 }]);
    assert.equal(o.status, 201);
    assert.equal((await api('GET', `/orders/${o.body.data.id ?? o.body.data.order_id}`, { token: bob.token })).status, 404);
    await api('PUT', `/orders/${o.body.data.id ?? o.body.data.order_id}/cancel`, { token: alice.token });
  });
  test('customer can update profile name and phone through /auth/me', async () => {
    const u = await register('Profile User', 'profile@test.dev');
    const r = await api('PUT', '/auth/me', { token: u.token, body: { name: 'Updated User', phone: '012 345 678' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.name, 'Updated User');
    assert.equal(r.body.data.phone, '012 345 678');
    assert.equal(r.body.data.email, 'profile@test.dev');
    const me = await api('GET', '/auth/me', { token: u.token });
    assert.equal(me.body.data.name, 'Updated User');
    assert.equal(me.body.data.phone, '012 345 678');
  });
  test('profile update rejects an invalid phone number', async () => {
    const u = await register('Profile User 2', 'profile2@test.dev');
    const r = await api('PUT', '/auth/me', { token: u.token, body: { phone: 'abc' } });
    assert.equal(r.status, 400);
  });
  test('change password revokes old tokens', async () => {
    const u = await register('Carl', 'carl@test.dev');
    const r = await api('PUT', '/auth/password', { token: u.token, body: { current_password: 'Password123', new_password: 'NewPassword456' } });
    assert.equal(r.status, 200);
    assert.equal((await api('GET', '/auth/me', { token: u.token })).status, 401);
    assert.equal((await api('POST', '/auth/login', { body: { email: 'carl@test.dev', password: 'NewPassword456' } })).status, 200);
  });
  test('password reset flow (no email enumeration)', async () => {
    const a = await api('POST', '/auth/forgot-password', { body: { email: 'nobody@test.dev' } });
    const b = await api('POST', '/auth/forgot-password', { body: { email: 'bob@test.dev' } });
    assert.equal(a.status, 200); assert.equal(b.status, 200);
    assert.deepEqual(Object.keys(a.body).sort(), Object.keys(b.body).filter((k) => k !== 'dev_token').sort());
    assert.equal((await api('POST', '/auth/reset-password', { body: { token: 'x'.repeat(40), password: 'Whatever123' } })).status >= 400, true);
  });
});

describe('orders & stock', () => {
  const stock = async (id) => Number((await query('SELECT stock_quantity FROM products WHERE id=$1', [id])).rows[0].stock_quantity);

  test('duplicate lines are merged and over-stock is a clean 4xx', async () => {
    const r = await order(null, [{ id: 1, qty: 3 }, { id: 1, qty: 3 }]);
    assert.ok(r.status >= 400 && r.status < 500, `got ${r.status}`);
    assert.equal(await stock(1), 5);
  });
  test('server prices the order; client-sent prices are ignored', async () => {
    const r = await order(null, [{ id: 2, qty: 1, price: 0.01 }]);
    assert.equal(r.status, 201);
    assert.equal(Number(r.body.data.total_amount ?? r.body.data.total), 18 + 2); // 20 less 10% + shipping 2
    await api('PUT', `/orders/${r.body.data.id ?? r.body.data.order_id}/status`, { token: admin, body: { status: 'cancelled' } });
  });
  test('cancel restocks, and a cancelled order cannot be revived', async () => {
    const before = await stock(1);
    const r = await order(alice.token, [{ id: 1, qty: 2 }]);
    const id = r.body.data.id ?? r.body.data.order_id;
    assert.equal(await stock(1), before - 2);
    assert.equal((await api('PUT', `/orders/${id}/status`, { token: admin, body: { status: 'cancelled' } })).status, 200);
    assert.equal(await stock(1), before);
    assert.ok((await api('PUT', `/orders/${id}/status`, { token: admin, body: { status: 'delivered' } })).status >= 400);
    // cancelling twice must not restock twice
    await api('PUT', `/orders/${id}/status`, { token: admin, body: { status: 'cancelled' } });
    assert.equal(await stock(1), before);
  });
  test('only ordered products leave the cart', async () => {
    await api('POST', '/cart', { token: bob.token, body: { product_id: 1, quantity: 1 } });
    await api('POST', '/cart', { token: bob.token, body: { product_id: 2, quantity: 1 } });
    const o = await order(bob.token, [{ id: 1, qty: 1 }]);
    assert.equal(o.status, 201);
    const cart = await query(`SELECT product_id FROM cart_items ci JOIN carts c ON c.id=ci.cart_id WHERE c.user_id=$1`, [bob.id]);
    assert.deepEqual(cart.rows.map((r) => String(r.product_id)), ['2']);
    await api('PUT', `/orders/${o.body.data.id ?? o.body.data.order_id}/cancel`, { token: bob.token });
  });
  test('concurrent orders cannot oversell', async () => {
    await query('UPDATE products SET stock_quantity=3 WHERE id=1');
    const rs = await Promise.all([1, 2, 3, 4, 5].map(() => order(null, [{ id: 1, qty: 1 }])));
    assert.equal(rs.filter((r) => r.status === 201).length, 3);
    assert.equal(await stock(1), 0);
    await query('UPDATE products SET stock_quantity=50 WHERE id=1');
  });
});

describe('payments, shipments, tracking', () => {
  test('customers cannot confirm their own payment; admin and webhook can, idempotently', async () => {
    const o = await order(alice.token, [{ id: 1, qty: 1 }], { payment_method: 'khqr' });
    const id = o.body.data.id ?? o.body.data.order_id;
    const p = await query('SELECT id FROM payments WHERE order_id=$1', [id]);
    const pid = p.rows[0].id;
    assert.equal((await api('POST', `/payments/${pid}/confirm`, { token: alice.token })).status, 403);
    assert.equal((await api('POST', `/payments/${pid}/confirm`, { headers: { 'X-Webhook-Secret': 'wrong' } })).status >= 400, true);
    assert.equal((await api('POST', `/payments/${pid}/confirm`, { headers: { 'X-Webhook-Secret': 'hook_secret_for_tests_only_1234' } })).status, 200);
    assert.equal((await api('POST', `/payments/${pid}/confirm`, { token: admin })).status, 200);
    assert.equal((await query('SELECT payment_status FROM orders WHERE id=$1', [id])).rows[0].payment_status, 'paid');
    const status = await api('GET', `/orders/${id}/status`, { token: alice.token });
    assert.equal(status.status, 200);
    assert.equal(status.body.data.payment_status, 'paid');
    assert.ok(status.body.data.paid_at);
    assert.equal((await api('GET', `/orders/${id}/status`, { token: bob.token })).status, 404);
  });
  test('shipment moves order to shipped; delivered shipment delivers order; tracking hides order_id', async () => {
    const o = await order(alice.token, [{ id: 2, qty: 1 }]);
    const id = o.body.data.id ?? o.body.data.order_id;
    const s = await api('POST', '/shipments', { token: admin, body: { order_id: id } });
    assert.equal(s.status, 201);
    assert.equal((await query('SELECT order_status FROM orders WHERE id=$1', [id])).rows[0].order_status, 'shipped');
    const t = await api('GET', `/shipments/track/${s.body.data.tracking_number}`);
    assert.equal(t.status, 200);
    assert.equal('order_id' in t.body.data, false);
    assert.equal((await api('PUT', `/shipments/${s.body.data.id}`, { token: admin, body: { status: 'delivered' } })).status, 200);
    assert.equal((await query('SELECT order_status,payment_status FROM orders WHERE id=$1', [id])).rows[0].order_status, 'delivered');
  });
});

describe('reviews', () => {
  test('only buyers review; moderation publishes and updates the rating', async () => {
    assert.equal((await api('POST', '/reviews', { token: bob.token, body: { product_id: 2, rating: 5, comment: 'Great' } })).status, 403);
    const pendingOrder = await order(bob.token, [{ id: 1, qty: 1 }]);
    assert.equal(pendingOrder.status, 201);
    assert.equal((await api('POST', '/reviews', { token: bob.token, body: { product_id: 1, rating: 5, comment: 'Not received yet' } })).status, 403);

    const r = await api('POST', '/reviews', { token: alice.token, body: { product_id: 2, rating: 4, comment: 'Lovely scarf' } });
    assert.equal(r.status, 201);
    assert.equal((await api('POST', '/reviews', { token: alice.token, body: { product_id: 2, rating: 4, comment: 'again' } })).status, 409);
    assert.equal((await api('GET', '/reviews')).body.data.length, 0);
    const rid = r.body.data.review_id;
    assert.equal((await api('PUT', `/admin/reviews/${rid}`, { token: admin, body: { status: 'published' } })).status, 200);
    assert.equal((await api('GET', '/reviews')).body.data.length, 1);
    assert.equal(Number((await query('SELECT average_rating FROM products WHERE id=2')).rows[0].average_rating), 4);
    assert.equal((await api('DELETE', `/admin/reviews/${rid}`, { token: admin })).status, 200);
    assert.equal((await query('SELECT review_count FROM products WHERE id=2')).rows[0].review_count, 0);
  });
});

describe('promotions', () => {
  test('admin creates; public applies; limits enforced; order consumes usage', async () => {
    const c = await api('POST', '/admin/promotions', { token: admin, body: { code: 'save10', discount_percent: 10, min_order: 15, usage_limit: 1, status: 'active' } });
    assert.equal(c.status, 201);
    assert.equal(c.body.data.code, 'SAVE10');
    assert.equal((await api('POST', '/admin/promotions', { token: admin, body: { code: 'SAVE10', discount_percent: 5 } })).status, 409);
    assert.equal((await api('POST', '/discounts/apply', { body: { code: 'SAVE10', subtotal: 5 } })).status >= 400, true);
    assert.equal((await api('POST', '/discounts/apply', { body: { code: 'save10', subtotal: 50 } })).status, 200);
    const o = await order(alice.token, [{ id: 2, qty: 1 }], { discount_code: 'SAVE10', coupon_code: 'SAVE10' });
    assert.equal(o.status, 201);
    const id = o.body.data.id ?? o.body.data.order_id;
    assert.equal((await query('SELECT used_count FROM promotions WHERE code=$1', ['SAVE10'])).rows[0].used_count, 1);
    assert.ok((await api('POST', '/discounts/apply', { body: { code: 'SAVE10', subtotal: 50 } })).status >= 400);
    await api('PUT', `/orders/${id}/cancel`, { token: alice.token }); // releases the coupon
    assert.equal((await query('SELECT used_count FROM promotions WHERE code=$1', ['SAVE10'])).rows[0].used_count, 0);
    assert.equal((await api('PUT', `/admin/promotions/${c.body.data.id}`, { token: admin, body: { status: 'inactive' } })).body.data.is_active, false);
    assert.ok((await api('POST', '/discounts/apply', { body: { code: 'SAVE10', subtotal: 50 } })).status >= 400);
  });
});

describe('system', () => {
  test('notifications are per-user', async () => {
    const mine = await api('GET', '/notifications', { token: alice.token });
    assert.equal(mine.status, 200);
    assert.ok(mine.body.data.length > 0);
    assert.equal((await api('PUT', '/notifications/mark-all-read', { token: alice.token })).status, 200);
    assert.equal((await api('GET', '/notifications', { token: alice.token })).body.unread_count, 0);
  });
  test('CMS: admin writes, public reads, bad shape rejected', async () => {
    assert.equal((await api('POST', '/admin/cms', { token: alice.token, body: { policy: 'x' } })).status, 403);
    assert.equal((await api('POST', '/admin/cms', { token: admin, body: { policy: 'Returns in 7 days', evil: 1 } })).status, 400);
    assert.equal((await api('POST', '/admin/cms', { token: admin, body: { policy: 'Returns in 7 days' } })).status, 200);
    assert.equal((await api('GET', '/cms')).body.data.policy, 'Returns in 7 days');
  });
  test('contact form validates and stores', async () => {
    assert.equal((await api('POST', '/contact', { body: { name: '', email: 'bad', message: '' } })).status, 400);
    assert.equal((await api('POST', '/contact', { body: { name: 'A', email: 'a@b.co', message: '<b>hi</b>' } })).status, 201);
    assert.equal((await query('SELECT COUNT(*)::int n FROM contact_messages')).rows[0].n, 1);
  });
  test('dashboard, customers, audit logs', async () => {
    const d = await api('GET', '/dashboard/stats', { token: admin });
    assert.equal(d.status, 200);
    assert.equal(d.body.data.revenue_last_7_days.length, 7);
    const cu = await api('GET', '/admin/customers', { token: admin });
    assert.ok(cu.body.data.length >= 3);
    assert.equal((await api('GET', '/audit-logs', { token: admin })).status, 200);
  });
  test('deactivated user is locked out immediately; admin cannot lock self', async () => {
    const u = await register('Dan', 'dan@test.dev');
    assert.equal((await api('PUT', `/admin/customers/${u.id}`, { token: admin, body: { is_active: false } })).status, 200);
    assert.equal((await api('GET', '/auth/me', { token: u.token })).status, 401);
    const me = await api('GET', '/auth/me', { token: admin });
    assert.equal((await api('PUT', `/admin/customers/${me.body.user?.id ?? me.body.data?.id}`, { token: admin, body: { is_active: false } })).status, 422);
  });
});
