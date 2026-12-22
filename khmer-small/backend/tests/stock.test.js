import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { api, resetDb, start, stop, register, makeAdmin, makeStaff, seedProducts, query, ship } from './helpers.js';

let admin, staff, alice;
before(async () => {
  await resetDb(); await start(); await seedProducts();
  admin = await makeAdmin(); staff = await makeStaff(); alice = await register('Alice', 'alice@test.dev');
});
after(stop);
const stock = async (id) => Number((await query('SELECT stock_quantity FROM products WHERE id=$1', [id])).rows[0].stock_quantity);
const add = (token, id, body) => api('POST', `/admin/products/${id}/stock`, { token, body });

describe('restock', () => {
  test('staff and admin can add stock; history records who and why', async () => {
    const r = await add(staff, 1, { delta: 20, note: 'Supplier delivery' });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.stock_quantity, 25);
    assert.equal((await add(admin, 1, { delta: 5 })).body.data.stock_quantity, 30);
    const h = await api('GET', '/admin/products/1/stock-history', { token: staff });
    assert.equal(h.body.data.length, 2);
    assert.equal(h.body.data[1].delta, 20);
    assert.equal(h.body.data[1].stock_after, 25);
    assert.equal(h.body.data[1].reason, 'restock');
    assert.equal(h.body.data[1].user_name, 'Staff');
  });
  test('customers and guests are refused', async () => {
    assert.equal((await add(alice.token, 1, { delta: 1 })).status, 403);
    assert.equal((await add(null, 1, { delta: 1 })).status, 401);
    assert.equal((await api('GET', '/admin/products/1/stock-history', { token: alice.token })).status, 403);
  });
  test('stock can be reduced but never below zero; invalid input rejected', async () => {
    const before = await stock(2);
    assert.equal((await add(staff, 2, { delta: -(before + 1) })).status, 422);
    assert.equal(await stock(2), before);
    assert.equal((await add(staff, 2, { delta: -before })).body.data.stock_quantity, 0);
    for (const delta of [0, 1.5, 'abc', 1e9, null]) assert.equal((await add(staff, 2, { delta })).status, 400, String(delta));
    assert.equal((await add(staff, 999, { delta: 1 })).status, 404);
    assert.equal((await add(staff, 'abc', { delta: 1 })).status, 404);
    assert.equal(await stock(2), 0);
  });
  test('concurrent restocks all apply; concurrent reductions cannot go negative', async () => {
    await query('UPDATE products SET stock_quantity=0 WHERE id=1');
    await Promise.all(Array.from({ length: 10 }, () => add(staff, 1, { delta: 3 })));
    assert.equal(await stock(1), 30);
    const rs = await Promise.all(Array.from({ length: 10 }, () => add(staff, 1, { delta: -7 })));
    assert.equal(rs.filter((r) => r.status === 200).length, 4); // 4 x 7 = 28 <= 30
    assert.equal(await stock(1), 2);
  });
  test('editing stock through the product form is logged as an adjustment', async () => {
    await query('UPDATE products SET stock_quantity=10 WHERE id=1');
    const n = (await query('SELECT COUNT(*)::int c FROM stock_movements WHERE product_id=1')).rows[0].c;
    assert.equal((await api('PUT', '/products/1', { token: staff, body: { stock_quantity: 15 } })).status, 200);
    assert.equal((await api('PUT', '/products/1', { token: staff, body: { price: 11 } })).status, 200); // no stock change -> no log
    const rows = (await query(`SELECT delta,reason FROM stock_movements WHERE product_id=1 ORDER BY id DESC`)).rows;
    assert.equal(rows.length, n + 1);
    assert.deepEqual(rows[0], { delta: 5, reason: 'adjustment' });
  });
});

describe('low stock', () => {
  test('threshold is per product and drives the dashboard alert', async () => {
    await query('UPDATE products SET stock_quantity=8,low_stock_threshold=5');
    let d = await api('GET', '/dashboard/stats', { token: staff });
    assert.equal(d.body.data.low_stock.length, 0);
    assert.equal((await api('PUT', '/admin/products/1/low-stock-threshold', { token: staff, body: { low_stock_threshold: 10 } })).status, 200);
    d = await api('GET', '/dashboard/stats', { token: staff });
    assert.deepEqual(d.body.data.low_stock.map((x) => String(x.product_id)), ['1']);
    assert.equal((await api('PUT', '/admin/products/1/low-stock-threshold', { token: staff, body: { low_stock_threshold: -1 } })).status, 400);
    assert.equal((await api('GET', '/products/1')).body.data.low_stock_threshold, 10); // storefront normalizer reads it
    const list = await api('GET', '/admin/products', { token: staff });
    assert.equal(list.body.data.find((p) => String(p.product_id) === '1').low_stock_threshold, 10);
  });
  test('selling the last items is not blocked by the history table', async () => {
    await query('UPDATE products SET stock_quantity=1 WHERE id=1');
    const o = await api('POST', '/orders', { token: alice.token, body: { shipping_info: ship, payment_method: 'cod', items: [{ id: 1, qty: 1 }] } });
    assert.equal(o.status, 201);
  });
});
