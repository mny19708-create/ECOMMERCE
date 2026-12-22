import { env } from '../config/env.js';

export const escapeTelegramHtml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function sendTelegramMessage(text, chatId = env.TELEGRAM_CHAT_ID) {
  if (env.NODE_ENV === 'test') return false;
  if (!env.TELEGRAM_BOT_TOKEN || !chatId) {
    console.error('Telegram message not sent: bot token or chat ID is not configured');
    return false;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
      signal: AbortSignal.timeout(8000)
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      console.error('Telegram message rejected:', response.status);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Telegram message request failed:', error.name);
    return false;
  }
}
