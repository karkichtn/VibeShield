import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `Endpoint not found: ${req.method} ${req.path}`));
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    logger.warn('Handled application error', {
      code: err.code,
      statusCode: err.statusCode,
      path: req.path,
      message: err.message,
    });
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  // Express JSON parse error
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains invalid JSON.',
      },
    });
  }

  // CORS origin rejection
  if (err?.message === 'CORS_ORIGIN_DENIED') {
    return res.status(403).json({
      error: {
        code: 'CORS_DENIED',
        message: 'Origin is not allowed by CORS policy.',
      },
    });
  }

  logger.error('Unhandled server error', {
    path: req.path,
    method: req.method,
    message: err?.message || 'Unknown error',
  });

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: env.isProduction
        ? 'An unexpected server error occurred.'
        : err?.message || 'An unexpected server error occurred.',
    },
  });
}
