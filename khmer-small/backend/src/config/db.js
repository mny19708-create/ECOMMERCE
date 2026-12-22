import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

function sslOption() {
  const mode = env.DATABASE_SSL ?? (env.NODE_ENV === 'production' ? 'require' : 'disable');
  if (mode === 'disable') return false;
  return { rejectUnauthorized: mode === 'require' };
}

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: sslOption(),
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000
});

pool.on('error', (error) => console.error('Unexpected PostgreSQL pool error:', error));

export async function query(text, params = []) {
  return pool.query(text, params);
}

export async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
