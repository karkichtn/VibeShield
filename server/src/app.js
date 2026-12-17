import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { generalLimiter } from './middleware/rateLimiter.js';
import authRoutes from './routes/authRoutes.js';
import governanceRoutes from './routes/governanceRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import scanRoutes from './routes/scanRoutes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server / curl requests without Origin header
        if (!origin) return callback(null, true);
        if (env.clientOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS_ORIGIN_DENIED'));
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-VibeShield-Tokens', 'X-VibeShield-Session'],
      credentials: false,
      maxAge: 600,
    })
  );

  app.use((req, res, next) => {
    if (req.path === '/api/shadow/analyze') return next();
    return express.json({ limit: '64kb' })(req, res, next);
  });
  app.use('/api', generalLimiter);

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/scans', scanRoutes);
  app.use('/api', governanceRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
