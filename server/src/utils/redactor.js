const MAX_EVIDENCE_LENGTH = 240;

const PLACEHOLDER_VALUE_PATTERNS = [
  /^(?:your[_-]?|my[_-]?|insert[_-]?|replace[_-]?|enter[_-]?|sample[_-]?|example[_-]?|dummy[_-]?|fake[_-]?|mock[_-]?|test[_-]?)/i,
  /(?:placeholder|changeme|change[_-]?me|todo|fixme|replace[_-]?me|not[_-]?a[_-]?real|redacted)/i,
  /^<[^>]+>$/,
  /^\*{3,}$/,
  /^x{4,}$/i,
  /^0{6,}$/,
  /^(?:process\.env|os\.environ|import\.meta\.env|getenv)/i,
  /^\$\{[^}]+\}$/,
  /^localhost$/i,
  /^(?:password|password123|secret|secret123|apikey|token|admin|root|qwerty|12345678)$/i,
  /AKIAIOSFODNN7EXAMPLE/,
  /wJalrXUtnFEMI\/K7MDENG\/bPxRfiCYEXAMPLEKEY/,
];

/**
 * Checks whether an extracted literal looks like an obvious documentation placeholder.
 */
export function isObviousPlaceholder(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') return true;
  const cleaned = rawValue.trim().replace(/^["'`]|["'`]$/g, '').trim();
  if (!cleaned || cleaned.length < 4) return true;
  return PLACEHOLDER_VALUE_PATTERNS.some((pattern) => pattern.test(cleaned));
}

function maskTokenKeepPrefix(token, visible = 4) {
  if (!token || token.length <= visible + 2) return '[REDACTED]';
  return `${token.slice(0, visible)}***[REDACTED]`;
}

/**
 * Strips control characters, redacts known secret formats and credential assignment values,
 * and caps snippet length before saving to MongoDB, returning to clients, or sending to Gemini.
 */
export function redactEvidence(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';

  // Remove non-printable control chars except newline and tab
  let text = rawText.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

  // 1. Private key blocks or headers (keep marker type, redact any key material)
  text = text.replace(
    /(-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----)[\s\S]*?(?:-----END (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----|$)/gi,
    '$1\n[REDACTED_PRIVATE_KEY_MATERIAL]'
  );

  // 2. Connection URIs with inline credentials
  text = text.replace(
    /((?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|amqp|ftp|https?):\/\/[^:/@\s]+:)([^@\s]+)(@)/gi,
    '$1[REDACTED]$3'
  );

  // 3. AWS access keys
  text = text.replace(/\b((?:AKIA|ASIA|ABIA|ACCA)[0-9A-Z]{16})\b/g, (match) =>
    maskTokenKeepPrefix(match, 4)
  );

  // 4. Known API key / token prefixes
  text = text.replace(
    /\b(sk-ant-[A-Za-z0-9_-]{12,}|sk-proj-[A-Za-z0-9_-]{12,}|sk_live_[A-Za-z0-9]{12,}|rk_live_[A-Za-z0-9]{12,}|sk_test_[A-Za-z0-9]{12,}|sk-[A-Za-z0-9_-]{20,})\b/g,
    (match) => maskTokenKeepPrefix(match, 6)
  );
  text = text.replace(
    /\b(ghp_[A-Za-z0-9]{16,}|gho_[A-Za-z0-9]{16,}|ghs_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,})\b/g,
    (match) => maskTokenKeepPrefix(match, 4)
  );
  text = text.replace(/\b(AIza[0-9A-Za-z_-]{20,})\b/g, (match) => maskTokenKeepPrefix(match, 4));
  text = text.replace(/\b(xox[baprs]-[0-9A-Za-z-]{12,})\b/g, (match) => maskTokenKeepPrefix(match, 5));
  text = text.replace(/\b(ya29\.[0-9A-Za-z_-]{16,})\b/g, (match) => maskTokenKeepPrefix(match, 5));

  // 5. JWT tokens (three base64url segments)
  text = text.replace(
    /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    'eyJ***[REDACTED_JWT]'
  );

  // 6. Bearer Authorization headers
  text = text.replace(/(Bearer\s+)([A-Za-z0-9._~+/=-]{8,})/gi, '$1[REDACTED]');

  // 7. Generic key/value credential assignments (quoted or unquoted in .env/YAML/code)
  text = text.replace(
    /((?:aws[_-]?secret[_-]?access[_-]?key|api[_-]?key|openai[_-]?api[_-]?key|gemini[_-]?api[_-]?key|stripe[_-]?key|sendgrid[_-]?key|password|passwd|db[_-]?password|jwt[_-]?secret|session[_-]?secret|client[_-]?secret|auth[_-]?token|api[_-]?secret|access[_-]?token|private[_-]?key)["']?\s*[:=]\s*)(["'`])([^"'`]+)\2/gi,
    (_m, prefix, quote, value) => `${prefix}${quote}${isObviousPlaceholder(value) ? value : '[REDACTED]'}${quote}`
  );

  text = text.replace(
    /(\b(?:AWS_SECRET_ACCESS_KEY|API_KEY|OPENAI_API_KEY|GEMINI_API_KEY|STRIPE_KEY|PASSWORD|DB_PASSWORD|JWT_SECRET|SESSION_SECRET|CLIENT_SECRET|AUTH_TOKEN|API_SECRET|ACCESS_TOKEN)\s*=\s*)([^\s#"']+)/g,
    (_m, prefix, value) => `${prefix}${isObviousPlaceholder(value) ? value : '[REDACTED]'}`
  );

  // Trim and enforce max snippet length
  text = text.trim();
  if (text.length > MAX_EVIDENCE_LENGTH) {
    return `${text.slice(0, MAX_EVIDENCE_LENGTH - 3)}...`;
  }
  return text;
}

/**
 * Extracts a quoted literal value from a credential assignment line to check for placeholders.
 */
export function extractAssignedCredentialValue(line) {
  if (!line || typeof line !== 'string') return null;
  const quotedMatch = line.match(
    /(?:aws[_-]?secret[_-]?access[_-]?key|api[_-]?key|password|passwd|jwt[_-]?secret|session[_-]?secret|client[_-]?secret|auth[_-]?token|api[_-]?secret|access[_-]?token)["']?\s*[:=]\s*["'`]([^"'`]+)["'`]/i
  );
  if (quotedMatch) return quotedMatch[1];

  const envMatch = line.match(
    /(?:AWS_SECRET_ACCESS_KEY|API_KEY|PASSWORD|JWT_SECRET|SESSION_SECRET|CLIENT_SECRET|AUTH_TOKEN|API_SECRET|ACCESS_TOKEN)\s*=\s*([^\s#"']+)/i
  );
  if (envMatch) return envMatch[1];
  return null;
}

export function shouldSuppressSecretFinding(ruleId, rawEvidence) {
  if (!ruleId || !ruleId.startsWith('vibeshield.secrets.')) return false;
  if (!rawEvidence || typeof rawEvidence !== 'string') return false;

  // Never suppress private key headers unless explicitly marked example/mock
  if (ruleId === 'vibeshield.secrets.private-key-exposure') {
    return /(?:EXAMPLE|MOCK|FAKE|TEST_ONLY|PLACEHOLDER)/i.test(rawEvidence);
  }

  // Known AWS documentation example keys
  if (
    /AKIAIOSFODNN7EXAMPLE/.test(rawEvidence) ||
    /wJalrXUtnFEMI\/K7MDENG\/bPxRfiCYEXAMPLEKEY/.test(rawEvidence)
  ) {
    return true;
  }

  const assigned = extractAssignedCredentialValue(rawEvidence);
  if (assigned && isObviousPlaceholder(assigned)) {
    return true;
  }

  return false;
}
