const STORAGE_KEY = 'vibeshield_scan_tokens';
const TOKEN_REGEX = /^[a-f0-9]{64}$/;
const MAX_TOKENS = 50;

export function getStoredTokens() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((t) => typeof t === 'string' && TOKEN_REGEX.test(t)))].slice(
      0,
      MAX_TOKENS
    );
  } catch {
    return [];
  }
}

export function saveStoredToken(token) {
  if (typeof token !== 'string' || !TOKEN_REGEX.test(token)) return;
  try {
    const existing = getStoredTokens().filter((t) => t !== token);
    const updated = [token, ...existing].slice(0, MAX_TOKENS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function removeStoredToken(token) {
  try {
    const updated = getStoredTokens().filter((t) => t !== token);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
}
