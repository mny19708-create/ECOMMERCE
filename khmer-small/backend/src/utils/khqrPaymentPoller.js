import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import { checkBakongMd5, confirmKhqrPayment, pollIntervalForAge } from './khqrPayments.js';

const POLL_INTERVAL_MS = 5000;
const MAX_QR_AGE_MINUTES = 10;
const ADVISORY_LOCK_KEYS = [684321, 17];

export function startKhqrPaymentPoller() {
  if (env.NODE_ENV === 'test') return () => {};
  if (!env.BAKONG_ACCESS_TOKEN || !env.BAKONG_API_URL) {
    console.error('[KHQR poller] Not started: Bakong API credentials are not configured');
    return () => {};
  }

  const lastOutcomes = new Map();
  let stopped = false;
  let running = false;

  console.info(`[KHQR poller] Started (every ${POLL_INTERVAL_MS / 1000}s; max age ${MAX_QR_AGE_MINUTES} min)`);

  const poll = async () => {
    if (stopped || running) return;
    running = true;
    let client;
    let lockAcquired = false;

    try {
      client = await pool.connect();
      const lock = await client.query(
        'SELECT pg_try_advisory_lock($1,$2) AS acquired',
        ADVISORY_LOCK_KEYS,
      );
      lockAcquired = lock.rows[0]?.acquired === true;
      if (!lockAcquired) return;

      const pending = await client.query(
        `SELECT p.id,p.provider_reference,p.updated_at
         FROM payments p JOIN orders o ON o.id=p.order_id
         WHERE p.payment_method='khqr'
           AND p.payment_status='pending'
           AND o.payment_status='pending'
           AND o.order_status<>'cancelled'
           AND p.provider_reference IS NOT NULL
           AND p.provider_reference<>''
           AND p.updated_at >= NOW() - ($1::int * INTERVAL '1 minute')
         ORDER BY p.updated_at ASC,p.id ASC
         LIMIT 50`,
        [MAX_QR_AGE_MINUTES],
      );
      const activePaymentIds = new Set(pending.rows.map((payment) => String(payment.id)));
      for (const paymentId of lastOutcomes.keys()) {
        if (!activePaymentIds.has(paymentId)) lastOutcomes.delete(paymentId);
      }

      for (let i = 0; i < pending.rows.length; i += 5) {
        const batch = pending.rows.slice(i, i + 5);
        await Promise.all(batch.map(async (payment) => {
          const paymentId = String(payment.id);
          try {
            const ageMs = Date.now() - new Date(payment.updated_at).getTime();
            const check = await checkBakongMd5(payment.provider_reference, {
              minIntervalMs: pollIntervalForAge(ageMs),
            });
            if (check.paid) {
              const result = await confirmKhqrPayment(payment.id);
              lastOutcomes.delete(paymentId);
              if (result.payment.payment_status === 'paid' && result.newlyPaid) {
                console.info(`[KHQR poller] Payment ${paymentId} confirmed by Bakong`);
              } else if (result.payment.payment_status !== 'paid') {
                console.error(
                  `[KHQR poller] Bakong confirmed payment ${paymentId}, but database status is ${result.payment.payment_status}`,
                );
              }
            } else {
              const responseCode = check.responseCode || 'missing';
              const outcome = check.rateLimited ? 'rate-limited' : `response:${responseCode}`;
              if (lastOutcomes.get(paymentId) !== outcome) {
                console.warn(
                  check.rateLimited
                    ? `[KHQR poller] Bakong daily quota exceeded; payment ${paymentId} will be re-checked later`
                    : `[KHQR poller] Bakong has not confirmed payment ${paymentId} (responseCode=${responseCode})`,
                );
                lastOutcomes.set(paymentId, outcome);
              }
            }
          } catch (error) {
            const outcome = `error:${error.name || 'Error'}`;
            if (lastOutcomes.get(paymentId) !== outcome) {
              console.error(`[KHQR poller] Payment ${paymentId} verification failed:`, error.message);
              lastOutcomes.set(paymentId, outcome);
            }
          }
        }));
      }
    } catch (error) {
      console.error('[KHQR poller] Poll failed:', error.message);
    } finally {
      if (client && lockAcquired) {
        try {
          await client.query('SELECT pg_advisory_unlock($1,$2)', ADVISORY_LOCK_KEYS);
        } catch (error) {
          console.error('[KHQR poller] Advisory lock release failed:', error.message);
        }
      }
      client?.release();
      running = false;
    }
  };

  const timer = setInterval(() => { void poll(); }, POLL_INTERVAL_MS);
  void poll();

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}