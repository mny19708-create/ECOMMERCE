import { Router } from 'express';
import { z } from 'zod';
import { createRequire } from 'module';
import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { optionalAuth, requireAuth, hasPermission } from '../middleware/auth.js';
import { AppError, asyncHandler, idParams, sendData } from '../utils/http.js';
import { safeEqual } from '../utils/crypto.js';
import { setPaymentStatus } from '../utils/orders.js';
import { notify } from '../utils/notify.js';
import { audit } from '../utils/audit.js';
import { escapeTelegramHtml, sendTelegramMessage } from '../utils/telegram.js';
import {
  checkBakongMd5,
  confirmKhqrPayment,
  pollIntervalForAge,
  isBakongRateLimited,
  noteBakongRateLimited,
  countBakongCall,
} from '../utils/khqrPayments.js';

const router = Router();
idParams(router, 'paymentId');

const columns =
  'p.id AS payment_id,p.order_id,p.payment_method,p.amount,p.payment_status AS status,' +
  'p.payment_status,p.provider_reference,p.paid_at,p.created_at';
const out = (r) => ({ ...r, amount: Number(r.amount) });

// Last QR generated for each payment. Re-opening the QR modal must NOT create a new QR:
// every new QR has a new md5 and would overwrite payments.provider_reference, so a payment
// made with the QR the customer already scanned could no longer be matched by the poller.
const verifiedBakongAccounts = new Set();
const khqrCache = new Map(); // paymentId -> { qrString, qrImage, qrMd5, amount, expiresAtMs }
const pruneKhqrCache = () => {
  const now = Date.now();
  for (const [k, v] of khqrCache) if (v.expiresAtMs <= now) khqrCache.delete(k);
};

// ─── Lazy-load the bakong-khqr CommonJS package ───────────────────────────────
let _bakongMod = null;
function bakongMod() {
  if (!_bakongMod) {
    const require = createRequire(import.meta.url);
    _bakongMod = require('bakong-khqr');
  }
  return _bakongMod;
}

function validateBakongAccountId(accountId) {
  const value = String(accountId || '').trim();
  const parts = value.split('@');
  if (parts.length !== 2 || !parts[0] || !/^[a-z0-9_-]+$/i.test(parts[1])) {
    throw new AppError(
      400,
      `BAKONG_ACCOUNT_ID "${value}" មិនត្រឹមត្រូវ។ ត្រូវមានទម្រង់ដូចជា username@bank`,
      'INVALID_BAKONG_ACCOUNT',
    );
  }
  if (/^(x+|example|test|placeholder|username|your[-_]?name)$/i.test(parts[0])) {
    throw new AppError(
      400,
      'BAKONG_ACCOUNT_ID នៅតែជាតម្លៃគំរូ។ សូមបញ្ចូល Bakong account ធម្មតារបស់អ្នកក្នុងទម្រង់ username@bank',
      'INVALID_BAKONG_ACCOUNT',
    );
  }
  return value;
}

function bakongConfigured() {
  return !!(env.BAKONG_ACCOUNT_ID && env.BAKONG_MERCHANT_NAME && env.BAKONG_ACCESS_TOKEN);
}

// ─── Helper: generate a QR string + md5 via bakong-khqr ──────────────────────
async function validateBakongAccountExists(accountId) {
  const baseUrl = String(env.BAKONG_API_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new AppError(503, 'BAKONG_API_URL មិនទាន់ត្រូវបានកំណត់', 'BAKONG_NOT_CONFIGURED');
  }

  // The receiver account only needs to be verified once; skipping repeats saves Bakong's daily quota.
  if (verifiedBakongAccounts.has(accountId)) return;
  // Generating a QR does not need the API, so never block checkout when the quota is used up.
  if (isBakongRateLimited()) return;

  countBakongCall();
  const response = await fetch(`${baseUrl}/check_account_exist`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.BAKONG_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ accountId }),
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) {
    throw new AppError(502, `មិនអាចពិនិត្យ Bakong account បានទេ (HTTP ${response.status})`, 'BAKONG_ACCOUNT_CHECK_FAILED');
  }

  const result = await response.json();
  if (Number(result?.errorCode) === 17) {
    noteBakongRateLimited();
    return;
  }
  if (result?.responseCode === 0 || result?.responseCode === '0') {
    verifiedBakongAccounts.add(accountId);
    return;
  }
  if (result?.errorCode === 11) {
    throw new AppError(
      400,
      'រកមិនឃើញ Bakong receiver account។ សូមពិនិត្យ BAKONG_ACCOUNT_ID ឲ្យត្រឹមត្រូវ',
      'BAKONG_ACCOUNT_NOT_FOUND',
    );
  }
  throw new AppError(502, 'មិនអាចផ្ទៀងផ្ទាត់ Bakong receiver account បានទេ', 'BAKONG_ACCOUNT_CHECK_FAILED');
}

async function buildKhqrPayload({ amount, billNumber, expiresMs = 10 * 60 * 1000 }) {
  const accountId = validateBakongAccountId(env.BAKONG_ACCOUNT_ID);
  await validateBakongAccountExists(accountId);
  const amountNum = Number(Number(amount).toFixed(2));
  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    throw new AppError(
      400,
      'ចំនួនទឹកប្រាក់ Order មិនត្រឹមត្រូវ (ត្រូវធំជាង 0)',
      'INVALID_AMOUNT',
    );
  }

  const { BakongKHQR, IndividualInfo, khqrData } = bakongMod();
  const bakong = new BakongKHQR(env.BAKONG_ACCESS_TOKEN);
  const expirationTimestamp = Date.now() + Number(expiresMs);

  const info = new IndividualInfo(
    accountId,
    String(env.BAKONG_MERCHANT_NAME).trim().slice(0, 25),
    String(env.BAKONG_MERCHANT_CITY || 'Phnom Penh').trim().slice(0, 15),
    {
      currency: khqrData.currency.usd,
      accountInformation: env.BAKONG_ACCOUNT_INFO ? String(env.BAKONG_ACCOUNT_INFO).trim() : undefined,
      acquiringBank: env.BAKONG_ACQUIRING_BANK ? String(env.BAKONG_ACQUIRING_BANK).trim() : undefined,
      amount: amountNum,
      billNumber: String(billNumber).slice(0, 25),
      storeLabel: 'Khmer Handmade',
      terminalLabel: 'KH Shop',
      purposeOfTransaction: 'Order payment',
      expirationTimestamp,
    },
  );

  const result = bakong.generateIndividual(info);
  if (result?.status?.code !== 0 || !result?.data?.qr) {
    throw new Error(result?.status?.message || 'KHQR generation failed');
  }
  return { qrString: result.data.qr, qrMd5: result.data.md5 };
}

// ─── Helper: generate a QR image (data-URI PNG) via the qrcode package ────────
async function buildQrImage(qrString) {
  try {
    const { default: QRCode } = await import('qrcode');
    return await QRCode.toDataURL(qrString, { width: 512, margin: 4 });
  } catch (_) {
    return null; // non-fatal
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/payments/khqr/generate
// Generate a real KHQR QR code for a pending khqr order.
// Returns qr_string, qr_image (PNG data-URI), qr_md5, expires_at.
// ═══════════════════════════════════════════════════════════════════════════════
router.post(
  '/khqr/generate',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!bakongConfigured()) {
      throw new AppError(
        503,
        'KHQR មិនទាន់ត្រូវបានកំណត់នៅ Server។ Admin ត្រូវដំឡើង BAKONG_ACCOUNT_ID, BAKONG_MERCHANT_NAME និង BAKONG_ACCESS_TOKEN ក្នុង .env',
        'KHQR_NOT_CONFIGURED',
      );
    }

    const orderIdRaw = req.body?.order_id ?? req.body?.orderId;
    const { order_id } = z
      .object({ order_id: z.coerce.number().int().positive() })
      .parse({ order_id: orderIdRaw });

    const pRow = await query(
      `SELECT p.*, o.order_number, o.user_id
       FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE p.order_id = $1 AND (o.user_id = $2 OR $3)`,
      [order_id, req.user.id, hasPermission(req.user, 'orders')],
    );
    if (!pRow.rowCount) throw new AppError(404, 'រកមិនឃើញ Order');
    const payment = pRow.rows[0];

    if (payment.payment_method !== 'khqr')
      throw new AppError(400, 'Order នេះប្រើ COD មិនមែន KHQR', 'WRONG_METHOD');
    if (payment.payment_status === 'paid')
      throw new AppError(409, 'Order នេះបានទូទាត់រួចហើយ', 'ALREADY_PAID');

    const EXPIRES_MS = 10 * 60 * 1000; // 10 minutes
    const amountNow = Number(payment.amount);
    const cacheKey = String(payment.id);

    pruneKhqrCache();
    const cached = khqrCache.get(cacheKey);
    if (
      cached &&
      cached.amount === amountNow &&
      cached.expiresAtMs - Date.now() > 20_000 &&
      payment.provider_reference === cached.qrMd5
    ) {
      return sendData(res, {
        order_id: Number(order_id),
        order_number: payment.order_number,
        payment_id: payment.id,
        amount: amountNow,
        currency: 'USD',
        qr_string: cached.qrString,
        qr_image: cached.qrImage,
        qr_md5: cached.qrMd5,
        expires_at: new Date(cached.expiresAtMs).toISOString(),
      });
    }

    const expiresAtMs = Date.now() + EXPIRES_MS;
    const { qrString, qrMd5 } = await buildKhqrPayload({
      amount: amountNow,
      billNumber: payment.order_number || `ORD-${order_id}`,
      expiresMs: EXPIRES_MS,
    });

    await query(
      'UPDATE payments SET provider_reference = $1, updated_at = NOW() WHERE id = $2',
      [qrMd5, payment.id],
    );

    const qrImage = await buildQrImage(qrString);
    khqrCache.set(cacheKey, { qrString, qrImage, qrMd5, amount: amountNow, expiresAtMs });
    const expiresAt = new Date(expiresAtMs).toISOString();
    console.info(`[KHQR generate] order=${order_id} payment=${payment.id} md5=${qrMd5} expires=${expiresAt}`);

    sendData(res, {
      order_id: Number(order_id),
      order_number: payment.order_number,
      payment_id: payment.id,
      amount: Number(payment.amount),
      currency: 'USD',
      qr_string: qrString,
      qr_image: qrImage,
      qr_md5: qrMd5,
      expires_at: expiresAt,
    });
  }),
);

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/payments/khqr/check
// Frontend polls this every 3 s while displaying the QR.
// When Bakong confirms payment, the order is marked confirmed immediately.
// ═══════════════════════════════════════════════════════════════════════════════
router.post(
  '/khqr/check',
  requireAuth,
  asyncHandler(async (req, res) => {
    const orderIdRaw = req.body?.order_id ?? req.body?.orderId;
    const { order_id } = z
      .object({ order_id: z.coerce.number().int().positive() })
      .parse({ order_id: orderIdRaw });

    const pRow = await query(
      `SELECT p.*, o.order_number, o.user_id
       FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE p.order_id = $1 AND (o.user_id = $2 OR $3)`,
      [order_id, req.user.id, hasPermission(req.user, 'orders')],
    );
    if (!pRow.rowCount) throw new AppError(404, 'រកមិនឃើញ Order');
    const payment = pRow.rows[0];

    if (payment.payment_status === 'paid') {
      return sendData(res, {
        order_id: Number(order_id),
        payment_id: payment.id,
        status: 'paid',
        paid_at: payment.paid_at,
      });
    }

    const qrMd5 = payment.provider_reference;
    if (!qrMd5 || !env.BAKONG_ACCESS_TOKEN || !env.BAKONG_API_URL) {
      return sendData(res, {
        order_id: Number(order_id),
        payment_id: payment.id,
        status: 'pending',
      });
    }

    let paid = false;
    let responseCode = null;
    let errorCode = null;
    let rateLimited = false;
    // Admins pressing "ពិនិត្យ KHQR" may bypass the per-payment throttle (never the daily-quota pause).
    const force = req.body?.force === true && hasPermission(req.user, 'orders');
    const ageMs = Date.now() - new Date(payment.updated_at).getTime();
    try {
      const check = await checkBakongMd5(qrMd5, {
        minIntervalMs: force ? 0 : pollIntervalForAge(ageMs),
      });
      paid = check.paid;
      responseCode = check.responseCode;
      errorCode = check.errorCode ?? null;
      rateLimited = !!check.rateLimited;
    } catch (err) {
      console.error('[KHQR /check] Bakong API error:', err.message);
      return sendData(res, {
        order_id: Number(order_id),
        payment_id: payment.id,
        status: 'verification_unavailable',
      });
    }

    if (!paid) {
      return sendData(res, {
        order_id: Number(order_id),
        payment_id: payment.id,
        status: 'pending',
        provider_response_code: responseCode,
        provider_error_code: errorCode,
        rate_limited: rateLimited,
      });
    }

    const updateResult = await confirmKhqrPayment(payment.id);
    if (updateResult.payment.payment_status !== 'paid') {
      return sendData(res, {
        order_id: Number(order_id),
        payment_id: payment.id,
        status: updateResult.payment.payment_status,
      });
    }

    sendData(res, {
      order_id: Number(order_id),
      payment_id: updateResult.payment.id,
      status: 'paid',
      paid_at: updateResult.payment.paid_at,
    });
  }),
);

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/payments – get payment record for an order (kept for compatibility)
// ═══════════════════════════════════════════════════════════════════════════════
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { order_id } = z.object({ order_id: z.coerce.number().int().positive() }).parse(req.body);
    const r = await query(
      `SELECT ${columns} FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.order_id = $1 AND o.user_id = $2`,
      [order_id, req.user.id],
    );
    if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញ Order');
    sendData(res, out(r.rows[0]), 201);
  }),
);

// ═══════════════════════════════════════════════════════════════════════════════
// GET /api/payments/:paymentId
// ═══════════════════════════════════════════════════════════════════════════════
router.get(
  '/:paymentId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const admin = hasPermission(req.user, 'orders');
    const r = await query(
      `SELECT ${columns} FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.id = $1 AND ($2 OR o.user_id = $3)`,
      [req.params.paymentId, admin, req.user.id],
    );
    if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញការទូទាត់');
    sendData(res, out(r.rows[0]));
  }),
);

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/payments/:paymentId/confirm
// Admin-only or webhook-based manual confirm (COD or bank-transfer fallback).
// ═══════════════════════════════════════════════════════════════════════════════
router.post(
  '/:paymentId/confirm',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const header = req.headers['x-webhook-secret'];
    const viaWebhook =
      !!env.PAYMENT_WEBHOOK_SECRET &&
      typeof header === 'string' &&
      safeEqual(header, env.PAYMENT_WEBHOOK_SECRET);
    const canManageOrders =
      hasPermission(req.user, 'orders') &&
      (req.user.role !== 'admin' || !env.ADMIN_2FA_REQUIRED || req.auth?.tfa);
    if (!viaWebhook && !canManageOrders) {
      throw req.user
        ? new AppError(403, 'អ្នកមិនមានសិទ្ធិប្រើមុខងារនេះទេ', 'FORBIDDEN')
        : new AppError(401, 'សូមចូលគណនីជាមុនសិន', 'UNAUTHORIZED');
    }

    const body = z
      .object({ transaction_ref: z.string().trim().max(180).optional() })
      .parse(req.body ?? {});

    const result = await withTransaction(async (c) => {
      const p = await c.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [req.params.paymentId]);
      if (!p.rowCount) throw new AppError(404, 'រកមិនឃើញការទូទាត់');
      const payment = p.rows[0];
      if (payment.payment_status === 'paid') return payment;
      if (payment.payment_status !== 'pending') {
        throw new AppError(
          409,
          `មិនអាចបញ្ជាក់ការទូទាត់ដែលមានស្ថានភាព "${payment.payment_status}" បានទេ`,
          'INVALID_STATE',
        );
      }
      const o = await c.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [payment.order_id]);
      const order = o.rows[0];
      if (order.order_status === 'cancelled') {
        throw new AppError(422, 'ការបញ្ជាទិញត្រូវបានលុបចោលរួចហើយ', 'ORDER_CANCELLED');
      }
      await setPaymentStatus(c, payment.order_id, 'paid', ['pending']);
      if (body.transaction_ref) {
        await c.query('UPDATE payments SET provider_reference = $1 WHERE id = $2', [
          body.transaction_ref,
          payment.id,
        ]);
      }
      if (order.order_status === 'pending') {
        await c.query(
          `UPDATE orders SET order_status = 'confirmed', updated_at = NOW() WHERE id = $1`,
          [order.id],
        );
      }
      await notify(
        order.user_id,
        {
          title: `✅ ទទួលបានការទូទាត់ ${order.order_number}`,
          type: 'payment',
          data: { order_id: order.id },
        },
        c,
      );
      return (await c.query('SELECT * FROM payments WHERE id = $1', [payment.id])).rows[0];
    });

    if (req.user) await audit(req, 'payment_confirmed', 'payment', req.params.paymentId);
    sendData(res, {
      payment_id: result.id,
      order_id: result.order_id,
      status: result.payment_status,
      payment_status: result.payment_status,
      amount: Number(result.amount),
      paid_at: result.paid_at,
    });
  }),
);

export default router;