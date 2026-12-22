import { query } from '../config/db.js';

/** Best-effort audit trail: failing to log never fails the request. Never put secrets in `meta`. */
export async function audit(req, action, entity = null, entityId = null, meta = null) {
  try {
    await query(
      'INSERT INTO audit_logs(user_id,user_name,action,entity,entity_id,ip_address,meta) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [req.user?.id ?? null, req.user?.full_name ?? null, action, entity, entityId == null ? null : String(entityId), req.ip ?? null, meta ? JSON.stringify(meta) : null]
    );
  } catch (error) {
    console.error('audit log failed:', error.message);
  }
}
