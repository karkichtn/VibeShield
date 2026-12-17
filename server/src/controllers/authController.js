import { isDatabaseConnected } from '../config/db.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { logAuditEvent } from '../services/auditService.js';
import { AppError } from '../utils/AppError.js';
import { generateSessionToken, hashPassword, verifyPassword } from '../utils/cryptoBox.js';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = new Set(['admin', 'reviewer', 'builder']);

function assertDb() {
  if (!isDatabaseConnected()) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'MongoDB is unavailable. Workspace auth requires MongoDB.');
  }
}

export async function getAuthBootstrap(_req, res) {
  assertDb();
  const count = await User.countDocuments();
  return res.status(200).json({ hasUsers: count > 0 });
}

export async function register(req, res) {
  assertDb();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim();
  const password = String(req.body?.password || '');

  if (!EMAIL_RE.test(email) || email.length > 180) {
    throw new AppError(400, 'INVALID_EMAIL', 'Enter a valid work email address.');
  }
  if (name.length < 2 || name.length > 120) {
    throw new AppError(400, 'INVALID_NAME', 'Name must be between 2 and 120 characters.');
  }
  if (password.length < 8 || password.length > 128) {
    throw new AppError(400, 'WEAK_PASSWORD', 'Password must be at least 8 characters long.');
  }

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
  }

  // First user bootstrapping the local workspace becomes admin; all subsequent signups default to builder
  const userCount = await User.countDocuments();
  const role = userCount === 0 ? 'admin' : 'builder';
  const passwordHash = await hashPassword(password);

  const user = await User.create({
    email,
    name,
    passwordHash,
    role,
    status: 'active',
    lastLoginAt: new Date(),
  });

  const { rawToken, tokenHash } = generateSessionToken();
  await Session.create({
    tokenHash,
    userId: user._id,
    userAgent: String(req.get('User-Agent') || '').slice(0, 240),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });

  await logAuditEvent({
    user: user.toPublic(),
    action: 'auth.register',
    targetType: 'user',
    targetId: String(user._id),
    targetName: user.email,
    summary: `Registered ${user.email} as ${role}${userCount === 0 ? ' (workspace bootstrap)' : ''}`,
  });

  return res.status(201).json({
    sessionToken: rawToken,
    user: user.toPublic(),
  });
}

export async function login(req, res) {
  assertDb();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!EMAIL_RE.test(email) || !password) {
    throw new AppError(400, 'INVALID_CREDENTIALS', 'Email and password are required.');
  }

  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (user.status !== 'active') {
    throw new AppError(
      403,
      'ACCOUNT_REVOKED',
      'This account has been offboarded and all workspace access was revoked.'
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const { rawToken, tokenHash } = generateSessionToken();
  await Session.create({
    tokenHash,
    userId: user._id,
    userAgent: String(req.get('User-Agent') || '').slice(0, 240),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });

  await logAuditEvent({
    user: user.toPublic(),
    action: 'auth.login',
    targetType: 'user',
    targetId: String(user._id),
    targetName: user.email,
    summary: `${user.email} signed in (${user.role})`,
  });

  return res.status(200).json({
    sessionToken: rawToken,
    user: user.toPublic(),
  });
}

export async function logout(req, res) {
  if (req.sessionTokenHash && isDatabaseConnected()) {
    await Session.deleteOne({ tokenHash: req.sessionTokenHash });
  }
  if (req.user) {
    await logAuditEvent({
      user: req.user.toPublic(),
      action: 'auth.logout',
      targetType: 'user',
      targetId: String(req.user._id),
      targetName: req.user.email,
      summary: `${req.user.email} signed out`,
    });
  }
  return res.status(200).json({ loggedOut: true });
}

export async function getMe(req, res) {
  return res.status(200).json({ user: req.user.toPublic() });
}

export async function listMembers(_req, res) {
  assertDb();
  const users = await User.find().sort({ createdAt: 1 });
  const activeSessionCounts = await Session.aggregate([
    { $match: { expiresAt: { $gt: new Date() } } },
    { $group: { _id: '$userId', count: { $sum: 1 } } },
  ]);
  const counts = new Map(activeSessionCounts.map((c) => [String(c._id), c.count]));
  return res.status(200).json({
    members: users.map((u) => ({ ...u.toPublic(), activeSessions: counts.get(String(u._id)) || 0 })),
  });
}

export async function updateMemberRole(req, res) {
  assertDb();
  const memberId = String(req.params.id || '');
  const role = String(req.body?.role || '').trim();
  if (!VALID_ROLES.has(role)) {
    throw new AppError(400, 'INVALID_ROLE', 'Role must be admin, reviewer, or builder.');
  }

  const target = await User.findById(memberId);
  if (!target) throw new AppError(404, 'MEMBER_NOT_FOUND', 'Workspace member not found.');

  if (String(target._id) === String(req.user._id) && role !== 'admin') {
    const otherAdmins = await User.countDocuments({
      _id: { $ne: target._id },
      role: 'admin',
      status: 'active',
    });
    if (otherAdmins === 0) {
      throw new AppError(400, 'LAST_ADMIN', 'Cannot demote the only active workspace admin.');
    }
  }

  const prevRole = target.role;
  target.role = role;
  await target.save();

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'member.role_updated',
    targetType: 'user',
    targetId: String(target._id),
    targetName: target.email,
    summary: `Changed ${target.email} role from ${prevRole} to ${role}`,
  });

  return res.status(200).json({ member: target.toPublic() });
}

export async function revokeMember(req, res) {
  assertDb();
  const memberId = String(req.params.id || '');
  const target = await User.findById(memberId);
  if (!target) throw new AppError(404, 'MEMBER_NOT_FOUND', 'Workspace member not found.');

  if (String(target._id) === String(req.user._id)) {
    throw new AppError(400, 'SELF_REVOKE_BLOCKED', 'You cannot offboard your own active admin account.');
  }

  target.status = 'revoked';
  target.revokedAt = new Date();
  await target.save();

  // Instantly terminate every active session for the offboarded member
  const deleted = await Session.deleteMany({ userId: target._id });

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'member.revoked',
    targetType: 'user',
    targetId: String(target._id),
    targetName: target.email,
    summary: `Offboarded ${target.email} and revoked ${deleted.deletedCount} active session(s)`,
    metadata: { sessionsRevoked: deleted.deletedCount },
  });

  return res.status(200).json({
    member: target.toPublic(),
    sessionsRevoked: deleted.deletedCount,
  });
}

export async function restoreMember(req, res) {
  assertDb();
  const target = await User.findById(String(req.params.id || ''));
  if (!target) throw new AppError(404, 'MEMBER_NOT_FOUND', 'Workspace member not found.');

  target.status = 'active';
  target.revokedAt = null;
  await target.save();

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'member.restored',
    targetType: 'user',
    targetId: String(target._id),
    targetName: target.email,
    summary: `Restored workspace access for ${target.email}`,
  });

  return res.status(200).json({ member: target.toPublic() });
}

export async function listAuditEvents(req, res) {
  assertDb();
  const limit = Math.min(200, Math.max(10, Number.parseInt(req.query.limit || '80', 10) || 80));
  const actionPrefix = String(req.query.action || '').trim();
  const filter = actionPrefix ? { action: new RegExp(`^${actionPrefix.replace(/[^a-z0-9._-]/gi, '')}`) } : {};
  const events = await AuditEvent.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  return res.status(200).json({
    events: events.map((e) => ({
      id: String(e._id),
      actorEmail: e.actorEmail,
      actorRole: e.actorRole,
      action: e.action,
      targetType: e.targetType,
      targetName: e.targetName,
      summary: e.summary,
      metadata: e.metadata || {},
      createdAt: e.createdAt,
    })),
  });
}
