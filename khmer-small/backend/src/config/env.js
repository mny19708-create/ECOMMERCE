import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// env.js is at backend/src/config/env.js -> backend/.env is 2 levels up
const candidateEnvPaths = [
  path.resolve(__dirname, '../../.env'),
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../../.env')
];

const envPath = candidateEnvPaths.find((p) => fs.existsSync(p));
if (envPath) {
  dotenv.config({ path: envPath });
} else {
  dotenv.config();
}

const bool = z.enum(['true', 'false']).default('false').transform((v) => v === 'true');
const emptyToUndef = (v) => (v === '' ? undefined : v);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  APP_URL: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_SSL: z.preprocess(emptyToUndef, z.enum(['disable', 'require', 'no-verify']).optional()),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must contain at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  SHIPPING_FEE: z.coerce.number().min(0).max(1000).default(2),
  ADMIN_2FA_REQUIRED: bool,
  EXPOSE_DEV_CODES: bool,
  RATE_LIMIT_DISABLED: bool,
  PAYMENT_WEBHOOK_SECRET: z.preprocess(emptyToUndef, z.string().min(16).optional()),
  TELEGRAM_BOT_TOKEN: z.preprocess(emptyToUndef, z.string().optional()),
  TELEGRAM_CHAT_ID: z.preprocess(emptyToUndef, z.string().optional()),
  TELEGRAM_BOT_USERNAME: z.preprocess(emptyToUndef, z.string().regex(/^[A-Za-z0-9_]{3,33}$/).optional()),
  AI_API_KEY: z.preprocess(emptyToUndef, z.string().optional()),
  AI_API_URL: z.string().default('https://api.openai.com/v1/chat/completions'),
  AI_MODEL: z.string().default('gpt-4o-mini'),
  // Bakong KHQR – real payment integration
  BAKONG_ACCOUNT_ID: z.preprocess(emptyToUndef, z.string().optional()),
  BAKONG_MERCHANT_NAME: z.preprocess(emptyToUndef, z.string().max(25).optional()),
  BAKONG_MERCHANT_CITY: z.preprocess(emptyToUndef, z.string().max(15).optional().default('Phnom Penh')),
  BAKONG_ACCESS_TOKEN: z.preprocess(emptyToUndef, z.string().optional()),
  BAKONG_API_URL: z.string().default('https://api-bakong.nbc.gov.kh/v1'),
  BAKONG_ACCOUNT_INFO: z.preprocess(emptyToUndef, z.string().max(32).optional()),
  BAKONG_ACQUIRING_BANK: z.preprocess(emptyToUndef, z.string().max(32).optional())
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid backend environment configuration:');
  for (const i of parsed.error.issues) {
    console.error(`  - ${i.path.join('.')}: ${i.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const clientOrigins = env.CLIENT_ORIGIN.split(',').map((x) => x.trim()).filter(Boolean);
export const appUrl = env.APP_URL.replace(/\/$/, '');

if (env.NODE_ENV === 'production') {
  const problems = [];
  if (env.EXPOSE_DEV_CODES) problems.push('EXPOSE_DEV_CODES must be false in production');
  if (clientOrigins.includes('*')) problems.push('CLIENT_ORIGIN must not contain "*" in production');
  if (env.RATE_LIMIT_DISABLED) problems.push('RATE_LIMIT_DISABLED must be false in production');
  if (problems.length) {
    console.error('Unsafe production configuration:\n  - ' + problems.join('\n  - '));
    process.exit(1);
  }
}