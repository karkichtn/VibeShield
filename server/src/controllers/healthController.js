import { isDatabaseConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { isGeminiConfigured } from '../services/geminiService.js';
import { checkSemgrepAvailability } from '../services/semgrepService.js';

export async function getHealth(_req, res) {
  const semgrep = await checkSemgrepAvailability();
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
    github: {
      tokenConfigured: Boolean(env.githubToken),
    },
  });
}
