import { query } from '../config/db.js';

/** Create a notification. Pass a pg client as `db` to stay inside a transaction. */
export async function notify(userId, { title, message = null, type = 'info', data = null }, db = { query }) {
  if (!userId) return;
  await db.query('INSERT INTO notifications(user_id,title,message,type,data) VALUES($1,$2,$3,$4,$5)', [
    userId, title, message, type, data ? JSON.stringify(data) : null
  ]);
}

export async function notifyAdmins({ title, message = null, type = 'info', data = null }, db = { query }) {
  await db.query(
    `INSERT INTO notifications(user_id,title,message,type,data)
     SELECT id,$1,$2,$3,$4 FROM users WHERE role IN ('admin','staff') AND is_active=TRUE`,
    [title, message, type, data ? JSON.stringify(data) : null]
  );
}
