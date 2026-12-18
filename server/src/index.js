import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { startMonitorPoller } from './services/monitorService.js';
import { warmSemgrepCheck } from './services/semgrepService.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await connectDatabase();
  startMonitorPoller();
  warmSemgrepCheck().catch(() => {});

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info('VibeShield API server listening', {
      port: env.port,
      environment: env.nodeEnv,
      allowedOrigins: env.clientOrigins,
    });
  });

  const shutdown = async (signal) => {
    logger.info('Shutting down gracefully', { signal });
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 8000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Fatal startup error', { message: err.message });
  process.exit(1);
});
