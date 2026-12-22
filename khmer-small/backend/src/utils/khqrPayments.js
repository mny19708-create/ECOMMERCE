import { env } from '../config/env.js';
import { withTransaction } from '../config/db.js';
import { AppError } from './http.js';
import { setPaymentStatus } from './orders.js';
import { notify } from './notify.js';
import { escapeTelegramHtml, sendTelegramMessage } from './telegram.js';

export function isBakongPaymentConfirmed(response) {
  return String(response?.responseCode ?? '').trim() === '0';
}

// ── Bakong API quota protection ───────────────────────────────────────────────
// The Bakong Open API only allows a limited number of requests per day (about 100 for this token).
// When it is exceeded Bakong answers errorCode 17 ("Daily request limit ... exceeded").
// Every caller (poller, customer modal, admin button) shares the throttling below.
const RATE_LIMIT_ERROR_CODE = 17;
const RATE_LIMIT_BACKOFF_MS = 30 * 60 * 1000;
let blockedUntil = 0;
let usage = { day: '', calls: 0 };
const lastChecks = new Map(); // md5 -> { at, result }

// Young QR codes are checked often, older ones rarely (saves quota).
export function pollIntervalForAge(ageMs) {
  if (!Number.isFinite(ageMs) || ageMs < 60_000) return 8_000;
  if (ageMs < 180_000) return 20_000;
  return 60_000;
}

export function isBakongRateLimited() {
  return Date.now() < blockedUntil;
}

export function noteBakongRateLimited() {
  const wasBlocked = isBakongRateLimited();
  blockedUntil = Date.now() + RATE_LIMIT_BACKOFF_MS;
  if (!wasBlocked) {
    console.error(
      '[Bakong] Daily request limit exceeded (errorCode 17). Pausing Bakong calls for 30 minutes. ' +
      'Admins can still confirm payments with "បង់ផ្ទាល់".',
    );
  }
}

export function countBakongCall() {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Phnom_Penh' });
  if (usage.day !== day) usage = { day, calls: 0 };
  usage.calls += 1;
  if (usage.calls % 10 === 0) {
    console.info(`[Bakong] ${usage.calls} API calls made today (counter resets when the server restarts)`);
  }
}

export async function checkBakongMd5(md5, { minIntervalMs = 0 } = {}) {
  const baseUrl = String(env.BAKONG_API_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl || !env.BAKONG_ACCESS_TOKEN) {
    return { paid: false, data: null };
  }

  const now = Date.now();
  if (now < blockedUntil) {
    return { paid: false, responseCode: '1', errorCode: RATE_LIMIT_ERROR_CODE, rateLimited: true, data: null };
  }
  const last = lastChecks.get(md5);
  if (minIntervalMs > 0 && last && now - last.at < minIntervalMs) return last.result;

  // Remember the attempt first so a failing request is not retried every few seconds.
  lastChecks.set(md5, {
    at: now,
    result: { paid: false, responseCode: null, errorCode: null, rateLimited: false, data: null },
  });
  if (lastChecks.size > 500) {
    for (const key of lastChecks.keys()) {
      lastChecks.delete(key);
      if (lastChecks.size <= 250) break;
    }
  }

  countBakongCall();
  const resp = await fetch(`${baseUrl}/check_transaction_by_md5`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.BAKONG_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ md5 }),
    signal: AbortSignal.timeout(7000),
  });
  const text = await resp.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = null; }

  if (Number(json?.errorCode) === RATE_LIMIT_ERROR_CODE) {
    noteBakongRateLimited();
    const limited = { paid: false, responseCode: '1', errorCode: RATE_LIMIT_ERROR_CODE, rateLimited: true, data: null };
    lastChecks.set(md5, { at: Date.now(), result: limited });
    return limited;
  }
  if (!resp.ok) throw new Error(`Bakong API HTTP ${resp.status}`);
  if (!json) throw new Error('Bakong API returned an invalid response');

  const rawResponseCode = String(json?.responseCode ?? '').trim();
  const result = {
    paid: isBakongPaymentConfirmed(json),
    responseCode: /^[A-Za-z0-9_-]{1,32}$/.test(rawResponseCode) ? rawResponseCode : null,
    errorCode: json?.errorCode ?? null,
    rateLimited: false,
    data: json?.data ?? null,
  };
  lastChecks.set(md5, { at: Date.now(), result });
  return result;
}

export async function confirmKhqrPayment(paymentId) {
  const result = await withTransaction(async (client) => {
    const found = await client.query(
      `SELECT p.*,o.order_number,o.user_id,o.order_status
       FROM payments p JOIN orders o ON o.id=p.order_id
       WHERE p.id=$1 FOR UPDATE OF p,o`,
      [paymentId],
    );
    if (!found.rowCount) throw new AppError(404, 'រកមិនឃើញការទូទាត់');

    const payment = found.rows[0];
    if (payment.payment_status === 'paid') {
      return { payment, newlyPaid: false };
    }
    if (payment.payment_status !== 'pending' || payment.payment_method !== 'khqr' || payment.order_status === 'cancelled') {
      return { payment, newlyPaid: false };
    }

    await setPaymentStatus(client, payment.order_id, 'paid', ['pending']);
    if (payment.order_status === 'pending') {
      await client.query(
        `UPDATE orders SET order_status='confirmed',updated_at=NOW() WHERE id=$1 AND order_status='pending'`,
        [payment.order_id],
      );
    }
    await notify(
      payment.user_id,
      {
        title: `✅ ទទួលបានការទូទាត់ ${payment.order_number}`,
        type: 'payment',
        data: { order_id: payment.order_id },
      },
      client,
    );

    const updated = await client.query('SELECT * FROM payments WHERE id=$1', [payment.id]);
    return { payment: updated.rows[0], newlyPaid: true, order_number: payment.order_number };
  });

  if (result.newlyPaid) {
    void sendTelegramMessage(
      `✅ <b>ទទួលបានការទូទាត់ KHQR</b>\n\n` +
      `លេខ Order: ${escapeTelegramHtml(result.order_number)}\n` +
      `សរុប: $${Number(result.payment.amount).toFixed(2)}\n` +
      `ស្ថានភាព: បានទូទាត់រួច`,
    );
  }

  return result;
}