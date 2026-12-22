import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { api, resetDb, start, stop, register } from './helpers.js';

let alice, bob;
before(async () => {
  await resetDb(); await start();
  alice = await register('Alice', 'alice@test.dev');
  bob = await register('Bob', 'bob@test.dev');
});
after(stop);

const addr = (extra = {}) => ({ recipient_name: 'Sok Dara', phone: '012345678', province_city: 'ភ្នំពេញ', detailed_address: 'ផ្ទះលេខ 12, ផ្លូវ 271', ...extra });
const list = async (token) => (await api('GET', '/addresses', { token })).body.data;

describe('address book', () => {
  test('guests are refused and bad ids are 404', async () => {
    assert.equal((await api('GET', '/addresses')).status, 401);
    assert.equal((await api('PUT', '/addresses/abc', { token: alice.token, body: addr() })).status, 404);
  });

  test('missing required fields are a 400 validation error, never a 500', async () => {
    for (const body of [{ phone: '012345678' }, addr({ province_city: undefined }), addr({ detailed_address: undefined }), addr({ recipient_name: undefined }), addr({ phone: '1' })]) {
      assert.equal((await api('POST', '/addresses', { token: alice.token, body })).status, 400, JSON.stringify(body));
    }
  });

  test('the first address becomes the default automatically; aliases are accepted', async () => {
    const r = await api('POST', '/addresses', { token: alice.token, body: { name: 'Sok Dara', phone: '012345678', province: 'សៀមរាប', street: 'Street 6, Sala Kamreuk' } });
    assert.equal(r.status, 201);
    assert.equal(r.body.data.is_default, true);
    assert.equal(r.body.data.province_city, 'សៀមរាប');
  });

  test('only one default at a time; setting another default moves it', async () => {
    const second = (await api('POST', '/addresses', { token: alice.token, body: addr({ recipient_name: 'Home' }) })).body.data;
    assert.equal(second.is_default, false);
    const moved = await api('PUT', `/addresses/${second.address_id}`, { token: alice.token, body: { is_default: true } });
    assert.equal(moved.status, 200);
    const rows = await list(alice.token);
    assert.equal(rows.filter((a) => a.is_default).length, 1);
    assert.equal(rows[0].address_id, second.address_id);
  });

  test('"false" as a string does not create a default; PUT only changes the fields sent', async () => {
    const a = (await api('POST', '/addresses', { token: alice.token, body: addr({ recipient_name: 'Office', is_default: 'false' }) })).body.data;
    assert.equal(a.is_default, false);
    const upd = await api('PUT', `/addresses/${a.address_id}`, { token: alice.token, body: { khan_district: 'ចំការមន' } });
    assert.equal(upd.body.data.khan_district, 'ចំការមន');
    assert.equal(upd.body.data.recipient_name, 'Office');
    assert.equal(upd.body.data.phone, '012345678');
    assert.equal(upd.body.data.is_default, false);
  });

  test('editing the default without is_default keeps it the default; is_default:false cannot leave no default', async () => {
    const def = (await list(alice.token)).find((a) => a.is_default);
    const upd = await api('PUT', `/addresses/${def.address_id}`, { token: alice.token, body: { detailed_address: 'New detail 99', is_default: false } });
    assert.equal(upd.body.data.is_default, true);
    assert.equal(upd.body.data.detailed_address, 'New detail 99');
    assert.equal((await list(alice.token)).filter((a) => a.is_default).length, 1);
  });

  test("users cannot see, edit or delete each other's addresses", async () => {
    const mine = (await list(alice.token))[0];
    assert.deepEqual(await list(bob.token), []);
    assert.equal((await api('PUT', `/addresses/${mine.address_id}`, { token: bob.token, body: { phone: '099999999' } })).status, 404);
    assert.equal((await api('DELETE', `/addresses/${mine.address_id}`, { token: bob.token })).status, 404);
    assert.ok((await list(alice.token)).some((a) => a.address_id === mine.address_id && a.phone !== '099999999'));
  });

  test('deleting the default promotes another address', async () => {
    const def = (await list(alice.token)).find((a) => a.is_default);
    assert.equal((await api('DELETE', `/addresses/${def.address_id}`, { token: alice.token })).status, 200);
    const rows = await list(alice.token);
    assert.ok(rows.length >= 1);
    assert.equal(rows.filter((a) => a.is_default).length, 1);
    assert.equal((await api('DELETE', `/addresses/${def.address_id}`, { token: alice.token })).status, 404);
  });

  test('at most 10 addresses per user', async () => {
    for (let i = (await list(bob.token)).length; i < 10; i++) {
      assert.equal((await api('POST', '/addresses', { token: bob.token, body: addr({ recipient_name: `Addr ${i}` }) })).status, 201);
    }
    const r = await api('POST', '/addresses', { token: bob.token, body: addr() });
    assert.equal(r.status, 422);
    assert.equal(r.body.code ?? r.body.error?.code, 'ADDRESS_LIMIT');
  });

  test('concurrent "make default" requests still leave exactly one default', async () => {
    const rows = await list(bob.token);
    await Promise.all(rows.slice(0, 6).map((a) => api('PUT', `/addresses/${a.address_id}`, { token: bob.token, body: { is_default: true } })));
    assert.equal((await list(bob.token)).filter((a) => a.is_default).length, 1);
  });
});
