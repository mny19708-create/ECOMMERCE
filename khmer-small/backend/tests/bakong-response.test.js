import { test } from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';
import { checkBakongMd5, isBakongPaymentConfirmed } from '../src/utils/khqrPayments.js';

test('recognizes Bakong success response codes as numbers or strings', () => {
  assert.equal(isBakongPaymentConfirmed({ responseCode: 0 }), true);
  assert.equal(isBakongPaymentConfirmed({ responseCode: '0' }), true);
  assert.equal(isBakongPaymentConfirmed({ responseCode: ' 0 ' }), true);
});

test('does not confirm pending or malformed Bakong responses', () => {
  assert.equal(isBakongPaymentConfirmed({ responseCode: 1 }), false);
  assert.equal(isBakongPaymentConfirmed({ responseCode: '1' }), false);
  assert.equal(isBakongPaymentConfirmed({}), false);
  assert.equal(isBakongPaymentConfirmed(null), false);
});

test('returns Bakong response code for pending payment diagnostics', async () => {
  const previousToken = env.BAKONG_ACCESS_TOKEN;
  const previousUrl = env.BAKONG_API_URL;
  const previousFetch = globalThis.fetch;
  env.BAKONG_ACCESS_TOKEN = 'test-token';
  env.BAKONG_API_URL = 'https://bakong.test/v1';
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ responseCode: 1, data: null }),
  });

  try {
    const result = await checkBakongMd5('test-md5');
    assert.equal(result.paid, false);
    assert.equal(result.responseCode, '1');
  } finally {
    env.BAKONG_ACCESS_TOKEN = previousToken;
    env.BAKONG_API_URL = previousUrl;
    globalThis.fetch = previousFetch;
  }
});
