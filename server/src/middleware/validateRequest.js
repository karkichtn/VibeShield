import { AppError } from '../utils/AppError.js';
import { validateGitHubRepoUrl } from '../utils/urlValidator.js';

export const ACCESS_TOKEN_REGEX = /^[a-f0-9]{64}$/;

export function validateScanBody(req, _res, next) {
  const repoUrl = req.body?.repoUrl ?? req.body?.url;
  try {
    req.validatedRepo = validateGitHubRepoUrl(repoUrl);
    next();
  } catch (err) {
    next(err);
  }
}

export function validateAccessTokenParam(req, _res, next) {
  const token = String(req.params?.accessToken || '').trim().toLowerCase();
  if (!ACCESS_TOKEN_REGEX.test(token)) {
    return next(
      new AppError(400, 'INVALID_ACCESS_TOKEN', 'Invalid scan access token format.')
    );
  }
  req.accessToken = token;
  next();
}

export function parseHistoryTokens(req, _res, next) {
  const headerVal = req.get('X-VibeShield-Tokens') || '';
  if (!headerVal.trim()) {
    req.historyTokens = [];
    return next();
  }

  const rawTokens = headerVal
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const uniqueValid = [...new Set(rawTokens.filter((t) => ACCESS_TOKEN_REGEX.test(t)))].slice(0, 50);
  req.historyTokens = uniqueValid;
  next();
}
