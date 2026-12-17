import { isDatabaseConnected } from '../config/db.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { logger } from '../utils/logger.js';

const SENSITIVE_KEY_RE = /secret|password|token|key|authorization|cookie|hash/i;

function sanitizeMetadata(meta) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return {};
  const clean = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SENSITIVE_KEY_RE.test(k)) continue;
    if (typeof v === 'string') clean[k] = v.slice(0, 240);
    else if (typeof v === 'number' || typeof v === 'boolean' || v === null) clean[k] = v;
    else if (Array.isArray(v)) clean[k] = v.slice(0, 12).map((x) => String(x).slice(0, 120));
  }
  return clean;
}

export async function logAuditEvent({
  user = null,
  action,
  targetType = '',
  targetId = '',
  targetName = '',
  summary,
  metadata = {},
}) {
  if (!isDatabaseConnected()) return null;
  try {
    return await AuditEvent.create({
      actorId: user?.id || (user?._id ? String(user._id) : null),
      actorEmail: user?.email || 'anonymous',
      actorRole: user?.role || 'visitor',
      action: String(action || 'event').slice(0, 80),
      targetType: String(targetType || '').slice(0, 60),
      targetId: String(targetId || '').slice(0, 120),
      targetName: String(targetName || '').slice(0, 200),
      summary: String(summary || action).slice(0, 500),
      metadata: sanitizeMetadata(metadata),
    });
  } catch (err) {
    logger.warn('Failed to write audit event', { action, message: err?.message });
    return null;
  }
}
