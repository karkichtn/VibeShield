import { isDatabaseConnected } from '../config/db.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { hashToken } from '../utils/cryptoBox.js';

function extractSessionToken(req) {
  const authHeader = req.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (/^[a-f0-9]{64}$/.test(token)) return token;
  }
  const custom = (req.get('X-VibeShield-Session') || '').trim();
  if (/^[a-f0-9]{64}$/.test(custom)) return custom;
  return null;
}

export async function resolveSessionUser(req) {
  const rawToken = extractSessionToken(req);
  if (!rawToken || !isDatabaseConnected()) return null;

  const tokenHash = hashToken(rawToken);
  const session = await Session.findOne({ tokenHash, expiresAt: { $gt: new Date() } }).lean();
  if (!session) return null;

  const user = await User.findById(session.userId);
  if (!user || user.status !== 'active') {
    await Session.deleteOne({ _id: session._id });
    return null;
  }

  req.sessionTokenHash = tokenHash;
  return user;
}

export async function attachOptionalAuth(req, _res, next) {
  try {
    const user = await resolveSessionUser(req);
    req.user = user || null;
    next();
  } catch {
    req.user = null;
    next();
  }
}

export async function requireAuth(req, _res, next) {
  try {
    if (!isDatabaseConnected()) {
      return next(
        new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is required for workspace authentication.')
      );
    }
    const user = await resolveSessionUser(req);
    if (!user) {
      return next(new AppError(401, 'AUTH_REQUIRED', 'Please sign in to your VibeShield workspace to continue.'));
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'AUTH_REQUIRED', 'Authentication required.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          'FORBIDDEN_ROLE',
          `This action requires one of the following roles: ${roles.join(', ')}.`
        )
      );
    }
    next();
  };
}
