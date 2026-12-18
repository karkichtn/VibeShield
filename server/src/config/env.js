import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseOrigins = (raw) => {
  if (!raw || typeof raw !== 'string') {
    return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number.parseInt(process.env.PORT || '5001', 10),
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
  githubToken: (process.env.GITHUB_TOKEN || '').trim(),
  githubWebhookSecret: (process.env.GITHUB_WEBHOOK_SECRET || '').trim(),
  vaultMasterKey: (process.env.VAULT_MASTER_KEY || '').trim(),
  oidcIssuer: (process.env.OIDC_ISSUER || '').trim().replace(/\/+$/, ''),
  oidcClientId: (process.env.OIDC_CLIENT_ID || '').trim(),
  oidcClientSecret: (process.env.OIDC_CLIENT_SECRET || '').trim(),
  oidcRedirectUri: (process.env.OIDC_REDIRECT_URI || '').trim(),
  oidcPostLoginUrl: (process.env.OIDC_POST_LOGIN_URL || 'http://localhost:5175/team').trim(),
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGIN),
  semgrepPath: (process.env.SEMGREP_PATH || 'semgrep').trim(),
  monitorPollMs: Number.parseInt(process.env.MONITOR_POLL_MS || '60000', 10),
  osvTimeoutMs: 12_000,
  maxFiles: 60,
  maxTotalBytes: 1024 * 1024, // 1 MB
  maxFileBytes: 128 * 1024,   // 128 KB per file
  semgrepTimeoutMs: 60_000,
  githubTimeoutMs: 15_000,
};
