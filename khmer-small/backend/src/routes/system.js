import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAuth, requireStaff, requireAdmin, requireSection } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { contactLimiter, chatLimiter } from '../middleware/limiters.js';
import { auditLogs, dashboardStats } from './admin.js';
import { escapeTelegramHtml as escapeHtml, sendTelegramMessage } from '../utils/telegram.js';

const router = Router();
const staffOnly = [requireAuth, requireStaff];
const adminOnly = [requireAuth, requireAdmin];

// The admin frontend calls these without the /admin prefix.
router.get('/dashboard/stats', ...staffOnly, requireSection('dashboard'), dashboardStats);
router.get('/audit-logs', ...adminOnly, auditLogs);

router.get('/cms', asyncHandler(async (_req, res) => {
  const r = await query(`SELECT content FROM cms_content WHERE key='site'`);
  res.json({ success: true, data: r.rows[0]?.content ?? {} });
}));

router.get('/settings/shipping', asyncHandler(async (_req, res) => {
  const r = await query(`SELECT content FROM cms_content WHERE key='settings'`);
  const fee = Number(r.rows[0]?.content?.shipping_fee);
  res.json({
    success: true,
    data: {
      shipping_fee: Number.isFinite(fee) && fee >= 0 ? fee : env.SHIPPING_FEE
    }
  });
}));

router.get('/settings/public', asyncHandler(async (_req, res) => {
  const r = await query(`SELECT content FROM cms_content WHERE key='settings'`);
  const settings = r.rows[0]?.content ?? {};
  res.json({
    success: true,
    data: {
      store_info: {
        name: settings.store_info?.name || 'Khmer Handmade & Souvenir',
        phone: settings.store_info?.phone || '',
        email: settings.store_info?.email || '',
        address: settings.store_info?.address || ''
      },
      payment_methods: {
        cod: settings.payment_methods?.cod !== false,
        khqr: settings.payment_methods?.khqr !== false
      }
    }
  });
}));

router.get('/chat/config', asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    data: {
      telegram_username: env.TELEGRAM_BOT_USERNAME || 'Khmade_bot'
    }
  });
}));

const chatSchema = z.object({
  session_id: z.string().trim().min(8).max(80),
  message: z.string().trim().min(1).max(2000)
});

const fallbackChatReply = (message) => {
  const text = message.toLowerCase();
  if (/shipping|delivery|ដឹក|ដឹកជញ្ជូន/.test(text)) {
    return 'អ្នកអាចមើលថ្លៃដឹកជញ្ជូន និងស្ថានភាពការដឹកបាននៅទំព័រ Checkout និង Tracking។ អ្នកត្រូវការជំនួយបន្ថែមឬអត់?';
  }
  if (/discount|coupon|បញ្ចុះ|កូដ/.test(text)) {
    return 'អ្នកអាចប្រើ Coupon នៅទំព័រ Checkout ឬមើល Coupon ពេលចុចលើផលិតផល។';
  }
  if (/order|ការបញ្ជាទិញ|ទិញ/.test(text)) {
    return 'សម្រាប់ពិនិត្យការបញ្ជាទិញ សូមបើកបញ្ជីការបញ្ជាទិញរបស់អ្នក ឬផ្ញើលេខតាមដានទៅ Admin។';
  }
  return 'សួស្តី! ខ្ញុំជាជំនួយការរបស់ Khmer Handmade។ សូមសួរអំពីផលិតផល, Discount, ការបញ្ជាទិញ, ឬការដឹកជញ្ជូន។';
};

async function aiChatReply(message) {
  if (!env.AI_API_KEY) return fallbackChatReply(message);
  try {
    const r = await fetch(env.AI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.AI_API_KEY}`
      },
      body: JSON.stringify({
        model: env.AI_MODEL,
        messages: [
          {
            role: 'system',
            content: 'You are a helpful Khmer Handmade store assistant. Answer briefly and accurately in Khmer when the customer writes Khmer.'
          },
          { role: 'user', content: message }
        ],
        temperature: 0.6
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!r.ok) return fallbackChatReply(message);
    const data = await r.json();
    return data.choices?.[0]?.message?.content?.trim() || fallbackChatReply(message);
  } catch {
    return fallbackChatReply(message);
  }
}

router.post('/chat', chatLimiter, asyncHandler(async (req, res) => {
  const d = chatSchema.parse(req.body);
  await query(
    `INSERT INTO chat_sessions(session_id,updated_at) VALUES($1,NOW())
     ON CONFLICT(session_id) DO UPDATE SET updated_at=NOW()`,
    [d.session_id]
  );
  await query(
    `INSERT INTO chat_messages(session_id,role,content) VALUES($1,'user',$2)`,
    [d.session_id, d.message]
  );

  const reply = await aiChatReply(d.message);
  const saved = await query(
    `INSERT INTO chat_messages(session_id,role,content) VALUES($1,'assistant',$2) RETURNING id,created_at`,
    [d.session_id, reply]
  );

  let telegramSent = false;
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    const text = `💬 <b>Website Chat</b>\nSession: ${escapeHtml(d.session_id)}\n\n${escapeHtml(d.message)}\n\n↩️ Reply to this message to answer in Telegram.`;
    telegramSent = await sendTelegramMessage(text);
    if (telegramSent) await query('UPDATE chat_messages SET telegram_sent=TRUE WHERE id=$1', [saved.rows[0].id]);
  }

  res.json({
    success: true,
    data: {
      session_id: d.session_id,
      reply,
      telegram_sent: telegramSent
    }
  });
}));

router.get('/chat/:sessionId/messages', asyncHandler(async (req, res) => {
  const sessionId = String(req.params.sessionId).slice(0, 80);
  const r = await query(
    `SELECT role,content,created_at FROM chat_messages WHERE session_id=$1 ORDER BY created_at ASC LIMIT 100`,
    [sessionId]
  );
  res.json({ success: true, data: r.rows });
}));

router.post('/telegram/chat-webhook', asyncHandler(async (req, res) => {
  const message = req.body?.message;
  if (!message) return res.json({ ok: true });

  const text = String(message.text || '').trim();
  const telegramChatId = String(message.chat?.id || '');

  // Deep-link: https://t.me/BOT_USERNAME?start=SESSION_ID
  const startMatch = text.match(/^\/start(?:@[\w]+)?(?:\s+([A-Za-z0-9_-]+))?/);
  if (startMatch?.[1]) {
    await query(
      `INSERT INTO chat_sessions(session_id,telegram_chat_id,updated_at) VALUES($1,$2,NOW())
       ON CONFLICT(session_id) DO UPDATE SET telegram_chat_id=EXCLUDED.telegram_chat_id,updated_at=NOW()`,
      [startMatch[1], telegramChatId]
    );
  }

  let sessionId = startMatch?.[1] || null;
  if (!sessionId && telegramChatId) {
    const linked = await query(
      `SELECT session_id FROM chat_sessions WHERE telegram_chat_id=$1 ORDER BY updated_at DESC LIMIT 1`,
      [telegramChatId]
    );
    sessionId = linked.rows[0]?.session_id || null;
  }

  if (sessionId && text && !startMatch) {
    await query(
      `INSERT INTO chat_messages(session_id,role,content,telegram_sent) VALUES($1,'assistant',$2,TRUE)`,
      [sessionId, text]
    );
  }
  res.json({ ok: true });
}));

const contactSchema = z.object({
  name: z.string().trim().min(1, 'សូមបញ្ចូលឈ្មោះ').max(100),
  email: z.string().trim().email('អ៊ីមែលមិនត្រឹមត្រូវ').max(255),
  message: z.string().trim().min(1, 'សូមបញ្ចូលសារ').max(2000)
});

// Replaces the old Telegram proxy: the message is always stored, and forwarded to Telegram when configured.
router.post('/contact', contactLimiter, asyncHandler(async (req, res) => {
  const d = contactSchema.parse(req.body);
  const saved = await query('INSERT INTO contact_messages(name,email,message) VALUES($1,$2,$3) RETURNING id', [d.name, d.email, d.message]);
  let telegramSent = false;
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    const text = `📩 <b>សារថ្មីពីគេហទំព័រ</b>\n\n👤 <b>ឈ្មោះ៖</b> ${escapeHtml(d.name)}\n📧 <b>អ៊ីមែល៖</b> ${escapeHtml(d.email)}\n💬 <b>សារ៖</b>\n${escapeHtml(d.message)}`;
    telegramSent = await sendTelegramMessage(text);
    if (telegramSent) await query('UPDATE contact_messages SET telegram_sent=TRUE WHERE id=$1', [saved.rows[0].id]);
  }
  res.status(201).json({ ok: true, success: true, data: { telegram_sent: telegramSent } });
}));

export default router;
