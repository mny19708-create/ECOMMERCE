import app from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from './config/db.js';
import { startKhqrPaymentPoller } from './utils/khqrPaymentPoller.js';
import { escapeTelegramHtml, sendTelegramMessage } from './utils/telegram.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let telegramOffset = 0;
let telegramPollTimer = null;
let telegramPolling = false;
let telegramRetryDelay = 3000;

async function pollTelegram() {
  if (!telegramPolling || !env.TELEGRAM_BOT_TOKEN) return;
  let nextPollDelay = 0;
  try {
    const url = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getUpdates`;
    const params = new URLSearchParams({ timeout: '25', allowed_updates: '["message"]' });
    if (telegramOffset) params.set('offset', String(telegramOffset));
    const response = await fetch(`${url}?${params}`, { signal: AbortSignal.timeout(35000) });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      console.error('Telegram polling rejected:', data.error_code || response.status);
      nextPollDelay = telegramRetryDelay;
      telegramRetryDelay = Math.min(telegramRetryDelay * 2, 60000);
      return;
    }
    telegramRetryDelay = 3000;

    for (const update of data.result || []) {
      telegramOffset = Math.max(telegramOffset, Number(update.update_id) + 1);
      const message = update.message;
      if (!message) continue;
      const text = String(message.text || '').trim();
      const chatId = String(message.chat?.id || '');

      if (env.TELEGRAM_CHAT_ID && chatId === String(env.TELEGRAM_CHAT_ID)) {
        const replySessionId = String(message.reply_to_message?.text || '')
          .match(/(?:^|\n)Session:\s*([A-Za-z0-9_-]{8,80})(?:\n|$)/)?.[1];
        if (text && replySessionId) {
          const linked = await query(
            `SELECT telegram_chat_id FROM chat_sessions WHERE session_id=$1`,
            [replySessionId]
          );
          const customerChatId = linked.rows[0]?.telegram_chat_id;
          const savedReply = await query(
            `INSERT INTO chat_messages(session_id,role,content) VALUES($1,'assistant',$2) RETURNING id`,
            [replySessionId, text]
          );
          if (customerChatId) {
            const sent = await sendTelegramMessage(
              `💬 <b>Admin</b>\n\n${escapeTelegramHtml(text)}`,
              customerChatId
            );
            if (sent) {
              await query(
                `UPDATE chat_messages SET telegram_sent=TRUE WHERE id=$1`,
                [savedReply.rows[0].id]
              );
            } else {
              console.error('Telegram admin reply was not delivered to customer');
            }
          }
        }
        continue;
      }

      const startMatch = text.match(/^\/start(?:@[\w]+)?(?:\s+([A-Za-z0-9_-]+))?/);
      if (startMatch?.[1]) {
        await query(
          `INSERT INTO chat_sessions(session_id,telegram_chat_id,updated_at) VALUES($1,$2,NOW())
           ON CONFLICT(session_id) DO UPDATE SET telegram_chat_id=EXCLUDED.telegram_chat_id,updated_at=NOW()`,
          [startMatch[1], chatId]
        );
        continue;
      }

      if (!text || !chatId) continue;
      const linked = await query(
        `SELECT session_id FROM chat_sessions WHERE telegram_chat_id=$1 ORDER BY updated_at DESC LIMIT 1`,
        [chatId]
      );
      if (linked.rows[0]?.session_id) {
        await query(
          `INSERT INTO chat_messages(session_id,role,content,telegram_sent) VALUES($1,'assistant',$2,TRUE)`,
          [linked.rows[0].session_id, text]
        );
      }
    }
  } catch (error) {
    console.error('Telegram polling failed:', error.name);
    nextPollDelay = telegramRetryDelay;
    telegramRetryDelay = Math.min(telegramRetryDelay * 2, 60000);
  } finally {
    if (telegramPolling) {
      telegramPollTimer = setTimeout(pollTelegram, nextPollDelay);
    }
  }
}

async function start() {
  try {
    const schemaPath = path.join(here, '..', 'database', 'schema.sql');
    await pool.query(await fs.readFile(schemaPath, 'utf8'));
  } catch (error) {
    console.error('Database migration failed:', error.message);
    await pool.end();
    process.exit(1);
  }

  const server = app.listen(env.PORT, () =>
    console.log(`Khmer Handmade API running at http://localhost:${env.PORT}`)
  );
  const stopKhqrPaymentPoller = startKhqrPaymentPoller();
  telegramPolling = Boolean(env.TELEGRAM_BOT_TOKEN);
  if (telegramPolling) void pollTelegram();
  const shutdown = async (signal) => {
    console.log(`${signal} received. Closing server...`);
    telegramPolling = false;
    if (telegramPollTimer) clearTimeout(telegramPollTimer);
    stopKhqrPaymentPoller();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

start();
