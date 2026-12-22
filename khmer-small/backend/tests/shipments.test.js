import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { api, resetDb, start, stop, register, makeAdmin, makeStaff, seedProducts, ship } from './helpers.js';

let admin, staff, alice, bob, orderId;
before(async () => {
  await resetDb(); await start(); await seedProducts();
  admin = await makeAdmin(); staff = await makeStaff();
  alice = await register('Alice', 'alice@test.dev'); bob = await register('Bob', 'bob@test.dev');
  const o = await api('POST', '/orders', { token: alice.token, body: { shipping_info: ship, payment_method: 'cod', items: [{ id: 1, qty: 1 }] } });
  orderId = o.body.data.id ?? o.body.data.order_id;
});
after(stop);

describe('shipments flow used by the admin panel and tracking page', () => {
  test('no shipment yet: owner gets 404, stranger gets 404, tracking unknown number 404', async () => {
    assert.equal((await api('GET', `/orders/${orderId}/shipment`, { token: alice.token })).status, 404);
    assert.equal((await api('GET', `/orders/${orderId}/shipment`, { token: bob.token })).status, 404);
    assert.equal((await api('GET', '/shipments/track/KH-TRK-00000000')).status, 404);
  });
  test('customers cannot create shipments; staff can, once per order', async () => {
    assert.equal((await api('POST', '/shipments', { token: alice.token, body: { order_id: orderId } })).status, 403);
    const s = await api('POST', '/shipments', { token: staff, body: { order_id: orderId, courier_name: 'VET' } });
    assert.equal(s.status, 201);
    assert.match(s.body.data.tracking_number, /^KH-TRK-\d{8}$/);
    assert.equal((await api('POST', '/shipments', { token: staff, body: { order_id: orderId } })).status >= 400, true);
  });
  test('owner sees the shipment; a stranger does not; public tracking works without login', async () => {
    const mine = await api('GET', `/orders/${orderId}/shipment`, { token: alice.token });
    assert.equal(mine.status, 200);
    assert.equal((await api('GET', `/orders/${orderId}/shipment`, { token: bob.token })).status, 404);
    const t = await api('GET', `/shipments/track/${mine.body.data.tracking_number}`);
    assert.equal(t.body.data.status, 'shipping');
    assert.equal(t.body.data.courier_name, 'VET');
    const d = await api('PUT', `/shipments/${mine.body.data.id}`, { token: staff, body: { status: 'delivered' } });
    assert.equal(d.status, 200);
    assert.equal((await api('GET', `/orders/${orderId}`, { token: alice.token })).body.data.order_status, 'delivered');
  });
  test('a cancelled order cannot be shipped', async () => {
    const o = await api('POST', '/orders', { token: alice.token, body: { shipping_info: ship, payment_method: 'cod', items: [{ id: 2, qty: 1 }] } });
    const id = o.body.data.id ?? o.body.data.order_id;
    await api('PUT', `/orders/${id}/cancel`, { token: alice.token });
    assert.equal((await api('POST', '/shipments', { token: admin, body: { order_id: id } })).status, 409);
  });
});
