const SECRET_KEY_NAMES = /token|key|secret|password|authorization|cookie|uri/i;

function sanitizeValue(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value
      .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
      .replace(/(mongodb(?:\+srv)?:\/\/[^:/@\s]+:)([^@\s]+)(@)/gi, '$1[REDACTED]$3')
      .replace(/\b(AIza[0-9A-Za-z_-]{10,}|ghp_[A-Za-z0-9]{10,}|sk-[A-Za-z0-9_-]{10,})\b/g, '[REDACTED]');
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY_NAMES.test(k) && typeof v === 'string') {
        clean[k] = v.length > 8 ? `${v.slice(0, 4)}...[REDACTED]` : '[REDACTED]';
      } else {
        clean[k] = sanitizeValue(v);
      }
    }
    return clean;
  }
  return value;
}

function emit(level, message, meta) {
  const entry = {
    time: new Date().toISOString(),
    level,
    message: sanitizeValue(message),
  };
  if (meta !== undefined) {
    entry.meta = sanitizeValue(meta);
  }
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message, meta) => emit('info', message, meta),
  warn: (message, meta) => emit('warn', message, meta),
  error: (message, meta) => emit('error', message, meta),
};
