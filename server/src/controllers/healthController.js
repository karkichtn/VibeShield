import { isDatabaseConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { isGeminiConfigured } from '../services/geminiService.js';
import { checkSemgrepAvailability, getCachedSemgrepStatus } from '../services/semgrepService.js';
import { isVaultConfigured } from '../utils/cryptoBox.js';

export async function getHealth(req, res) {
  const semgrep =
    req.query?.refresh === '1'
      ? await checkSemgrepAvailability()
      : getCachedSemgrepStatus();
  const dbConnected = isDatabaseConnected();
  const aiConfigured = isGeminiConfigured();

  res.status(200).json({
    status: 'ok',
    service: 'vibeshield-api',
    timestamp: new Date().toISOString(),
    database: {
      connected: dbConnected,
    },
    semgrep,
    ai: {
      configured: aiConfigured,
      model: env.geminiModel,
    },
    vault: {
      configured: isVaultConfigured(),
    },
    github: {
      tokenConfigured: Boolean(env.githubToken),
    },
  });
}
