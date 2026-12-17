import express from 'express';
import { isDatabaseConnected } from '../config/db.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { DataSourcePolicy } from '../models/DataSourcePolicy.js';
import { GovernedApp } from '../models/GovernedApp.js';
import { ShadowDiagnostic } from '../models/ShadowDiagnostic.js';
import { VaultSecret } from '../models/VaultSecret.js';
import { getAiGatewaySummary } from '../services/aiGatewayService.js';
import { logAuditEvent } from '../services/auditService.js';
import { getOrCreatePolicy } from '../services/policyService.js';
import { analyzeShadowAiLogs, SAMPLE_SHADOW_LOG } from '../services/shadowAiService.js';
import { AppError } from '../utils/AppError.js';
import { encryptSecretValue, isVaultConfigured, maskSecretPreview } from '../utils/cryptoBox.js';

const KEY_NAME_RE = /^[A-Z][A-Z0-9_]{1,63}$/;
const SAFE_SQL_IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/;

function assertDb() {
  if (!isDatabaseConnected()) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'MongoDB connection is required for Control Plane operations.');
  }
}

function appToDto(app) {
  return {
    id: String(app._id),
    name: app.name,
    repositoryName: app.repositoryName,
    repositoryUrl: app.repositoryUrl,
    defaultBranch: app.defaultBranch,
    ownerEmail: app.ownerEmail,
    source: app.source,
    visibility: app.visibility,
    environment: app.environment,
    deploymentTarget: app.deploymentTarget,
    status: app.status,
    policyGateStatus: app.policyGateStatus,
    policyViolations: app.policyViolations || [],
    latestScore: app.latestScore,
    severityCounts: app.severityCounts || { critical: 0, high: 0, medium: 0, low: 0, total: 0 },
    dependencySummary: app.dependencySummary || { status: 'pending', totalPackages: 0, vulnerableCount: 0, criticalCount: 0, highCount: 0, vulnerabilities: [] },
    secretNames: app.secretNames || [],
    dataSourceIds: (app.dataSourceIds || []).map(String),
    allowedAiModels: app.allowedAiModels || [],
    monthlyAiBudgetCents: app.monthlyAiBudgetCents ?? 100,
    monthlyAiSpendCents: app.monthlyAiSpendCents ?? 0,
    reviewNote: app.reviewNote || '',
    reviewedBy: app.reviewedBy || null,
    reviewedAt: app.reviewedAt || null,
    lastActivityAt: app.lastActivityAt,
    createdAt: app.createdAt,
  };
}

// ============ OVERVIEW ============
export async function getGovernanceOverview(_req, res) {
  assertDb();
  const [policy, appCounts, activeSecrets, latestShadow, aiSummary, recentAudit] = await Promise.all([
    getOrCreatePolicy(),
    GovernedApp.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    VaultSecret.countDocuments({ status: 'active' }),
    ShadowDiagnostic.findOne().sort({ createdAt: -1 }).lean(),
    getAiGatewaySummary(),
    AuditEvent.find().sort({ createdAt: -1 }).limit(8).lean(),
  ]);

  const counts = { pending_review: 0, approved: 0, blocked: 0, archived: 0 };
  for (const r of appCounts) {
    if (r._id in counts) counts[r._id] = r.count;
  }

  return res.status(200).json({
    apps: {
      total: counts.pending_review + counts.approved + counts.blocked + counts.archived,
      ...counts,
    },
    vault: { activeSecrets, configured: isVaultConfigured() },
    shadow: {
      lastRunAt: latestShadow?.createdAt || null,
      discoveredApps: latestShadow?.summary?.totalApps || 0,
      criticalApps: latestShadow?.summary?.criticalCount || 0,
      isSample: Boolean(latestShadow?.isSample),
    },
    aiGateway: {
      activeModel: aiSummary.activeModel,
      monthlySpendCents: aiSummary.monthlySpendCents,
      monthlyBudgetCents: aiSummary.monthlyBudgetCents,
      allowedCalls: aiSummary.allowedCalls,
      blockedCalls: aiSummary.blockedCalls,
    },
    policy: {
      blockOnCritical: policy.blockOnCritical,
      blockOnHighCves: policy.blockOnHighCves,
      minScoreThreshold: policy.minScoreThreshold,
      requireReviewerApproval: policy.requireReviewerApproval,
      defaultAppVisibility: policy.defaultAppVisibility,
      autoArchiveDays: policy.autoArchiveDays,
    },
    recentAudit: recentAudit.map((e) => ({
      id: String(e._id),
      action: e.action,
      actorEmail: e.actorEmail,
      summary: e.summary,
      createdAt: e.createdAt,
    })),
  });
}

// ============ POLICIES ============
export async function getPolicies(_req, res) {
  const policy = await getOrCreatePolicy();
  return res.status(200).json({ policy });
}

export async function updatePolicies(req, res) {
  assertDb();
  const policy = await getOrCreatePolicy();
  const b = req.body || {};

  if (typeof b.blockOnCritical === 'boolean') policy.blockOnCritical = b.blockOnCritical;
  if (typeof b.blockOnHighCves === 'boolean') policy.blockOnHighCves = b.blockOnHighCves;
  if (typeof b.requireReviewerApproval === 'boolean') policy.requireReviewerApproval = b.requireReviewerApproval;
  if (typeof b.minScoreThreshold === 'number' && b.minScoreThreshold >= 0 && b.minScoreThreshold <= 100) {
    policy.minScoreThreshold = Math.round(b.minScoreThreshold);
  }
  if (b.defaultAppVisibility === 'private' || b.defaultAppVisibility === 'workspace') {
    policy.defaultAppVisibility = b.defaultAppVisibility;
  }
  if (Array.isArray(b.allowedAiModels)) {
    policy.allowedAiModels = [...new Set(b.allowedAiModels.map((m) => String(m).trim()).filter(Boolean))].slice(0, 10);
  }
  if (typeof b.monthlyAiBudgetCents === 'number' && b.monthlyAiBudgetCents >= 0) {
    policy.monthlyAiBudgetCents = Math.min(1_000_000, Math.round(b.monthlyAiBudgetCents));
  }
  if (typeof b.perAppAiBudgetCents === 'number' && b.perAppAiBudgetCents >= 0) {
    policy.perAppAiBudgetCents = Math.min(1_000_000, Math.round(b.perAppAiBudgetCents));
  }
  if (typeof b.autoArchiveDays === 'number' && b.autoArchiveDays >= 7 && b.autoArchiveDays <= 730) {
    policy.autoArchiveDays = Math.round(b.autoArchiveDays);
  }
  if (typeof b.deploymentTargetLabel === 'string') {
    policy.deploymentTargetLabel = b.deploymentTargetLabel.trim().slice(0, 140);
  }
  policy.updatedBy = req.user.email;
  await policy.save();

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'policy.updated',
    targetType: 'policy',
    targetName: 'default',
    summary: `Updated workspace policy (minScore=${policy.minScoreThreshold}, blockCritical=${policy.blockOnCritical}, blockHighCves=${policy.blockOnHighCves}, budget=$${(policy.monthlyAiBudgetCents / 100).toFixed(2)})`,
  });

  return res.status(200).json({ policy });
}

// ============ APPS & REVIEW QUEUE ============
export async function listApps(req, res) {
  assertDb();
  const status = String(req.query.status || '').trim();
  const filter = ['pending_review', 'approved', 'blocked', 'archived'].includes(status) ? { status } : {};
  const apps = await GovernedApp.find(filter).sort({ updatedAt: -1 }).limit(200);
  return res.status(200).json({ apps: apps.map(appToDto) });
}

export async function createApp(req, res) {
  assertDb();
  const policy = await getOrCreatePolicy();
  const name = String(req.body?.name || '').trim();
  if (name.length < 2 || name.length > 140) {
    throw new AppError(400, 'INVALID_APP_NAME', 'App name must be between 2 and 140 characters.');
  }
  const envName = ['development', 'staging', 'production'].includes(req.body?.environment)
    ? req.body.environment
    : 'staging';
  const visibility = ['private', 'workspace', 'public_warning'].includes(req.body?.visibility)
    ? req.body.visibility
    : policy.defaultAppVisibility;

  const app = await GovernedApp.create({
    name,
    repositoryUrl: String(req.body?.repositoryUrl || '').trim().slice(0, 300),
    repositoryName: String(req.body?.repositoryName || name).trim().slice(0, 200),
    ownerEmail: String(req.body?.ownerEmail || req.user.email).trim().toLowerCase().slice(0, 180),
    source: 'manual',
    visibility,
    environment: envName,
    deploymentTarget: String(req.body?.deploymentTarget || policy.deploymentTargetLabel).trim().slice(0, 140),
    status: policy.requireReviewerApproval ? 'pending_review' : 'approved',
    policyGateStatus: policy.requireReviewerApproval ? 'needs_review' : 'pass',
    allowedAiModels: policy.allowedAiModels,
    monthlyAiBudgetCents: policy.perAppAiBudgetCents,
    lastActivityAt: new Date(),
  });

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'app.created',
    targetType: 'app',
    targetId: String(app._id),
    targetName: app.name,
    summary: `Registered governed app ${app.name} (${app.visibility}, ${app.environment})`,
  });

  return res.status(201).json({ app: appToDto(app) });
}

export async function updateApp(req, res) {
  assertDb();
  const app = await GovernedApp.findById(String(req.params.id || ''));
  if (!app) throw new AppError(404, 'APP_NOT_FOUND', 'Governed app not found.');

  const b = req.body || {};
  if (['private', 'workspace', 'public_warning'].includes(b.visibility)) app.visibility = b.visibility;
  if (['development', 'staging', 'production'].includes(b.environment)) app.environment = b.environment;
  if (typeof b.deploymentTarget === 'string') app.deploymentTarget = b.deploymentTarget.trim().slice(0, 140);
  if (typeof b.monthlyAiBudgetCents === 'number' && b.monthlyAiBudgetCents >= 0) {
    app.monthlyAiBudgetCents = Math.min(1_000_000, Math.round(b.monthlyAiBudgetCents));
  }
  if (Array.isArray(b.secretNames)) {
    app.secretNames = [...new Set(b.secretNames.map((s) => String(s).toUpperCase().trim()).filter((s) => KEY_NAME_RE.test(s)))];
  }
  if (Array.isArray(b.dataSourceIds)) {
    app.dataSourceIds = b.dataSourceIds.filter((id) => /^[a-f0-9]{24}$/i.test(String(id)));
  }
  app.lastActivityAt = new Date();
  await app.save();

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'app.updated',
    targetType: 'app',
    targetId: String(app._id),
    targetName: app.name,
    summary: `Updated controls for ${app.name}`,
  });

  return res.status(200).json({ app: appToDto(app) });
}

export async function reviewApp(req, res) {
  assertDb();
  const app = await GovernedApp.findById(String(req.params.id || ''));
  if (!app) throw new AppError(404, 'APP_NOT_FOUND', 'Governed app not found.');

  const decision = String(req.body?.decision || '').trim();
  const note = String(req.body?.note || '').trim().slice(0, 500);
  const map = { approve: 'approved', block: 'blocked', archive: 'archived', reopen: 'pending_review' };
  if (!(decision in map)) {
    throw new AppError(400, 'INVALID_DECISION', 'Decision must be approve, block, archive, or reopen.');
  }

  app.status = map[decision];
  app.reviewNote = note;
  app.reviewedBy = req.user.email;
  app.reviewedAt = new Date();
  if (decision === 'approve') app.policyGateStatus = 'pass';
  if (decision === 'block') app.policyGateStatus = 'blocked';
  app.lastActivityAt = new Date();
  await app.save();

  await logAuditEvent({
    user: req.user.toPublic(),
    action: `app.${map[decision]}`,
    targetType: 'app',
    targetId: String(app._id),
    targetName: app.name,
    summary: `${req.user.email} marked ${app.name} as ${map[decision]}${note ? `: ${note}` : ''}`,
  });

  return res.status(200).json({ app: appToDto(app) });
}

export async function archiveStaleApps(req, res) {
  assertDb();
  const policy = await getOrCreatePolicy();
  const cutoff = new Date(Date.now() - policy.autoArchiveDays * 24 * 60 * 60 * 1000);
  const result = await GovernedApp.updateMany(
    { status: { $ne: 'archived' }, lastActivityAt: { $lt: cutoff } },
    { $set: { status: 'archived', reviewNote: `Auto-archived after ${policy.autoArchiveDays} days inactive.` } }
  );

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'app.auto_archived',
    targetType: 'workspace',
    summary: `Archived ${result.modifiedCount} stale app(s) inactive > ${policy.autoArchiveDays} days`,
  });

  return res.status(200).json({ archivedCount: result.modifiedCount, cutoffDays: policy.autoArchiveDays });
}

export async function exportCiWorkflow(req, res) {
  assertDb();
  const app = await GovernedApp.findById(String(req.params.id || ''));
  if (!app) throw new AppError(404, 'APP_NOT_FOUND', 'Governed app not found.');
  const policy = await getOrCreatePolicy();

  const yaml = `# Generated by VibeShield Control Plane for ${app.name}
# Enforces policy gate (minScore=${policy.minScoreThreshold}, blockOnCritical=${policy.blockOnCritical}, blockOnHighCves=${policy.blockOnHighCves})
name: VibeShield Security Gate

on:
  pull_request:
    branches: [${app.defaultBranch || 'main'}]
  push:
    branches: [${app.defaultBranch || 'main'}]

jobs:
  vibeshield-audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run Semgrep static checks
        uses: returntocorp/semgrep-action@v1
        with:
          config: p/security-audit
          generateSarif: "1"
      - name: Policy reminder
        run: |
          echo "VibeShield gate: minScore=${policy.minScoreThreshold}, blockOnCritical=${policy.blockOnCritical}, blockOnHighCves=${policy.blockOnHighCves}"
`;
  res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="vibeshield-gate-${app.name.replace(/[^a-z0-9-_]/gi, '_')}.yml"`);
  return res.status(200).send(yaml);
}

// ============ SECRETS VAULT ============
export async function listVaultSecrets(_req, res) {
  assertDb();
  const secrets = await VaultSecret.find().sort({ updatedAt: -1 });
  return res.status(200).json({
    configured: isVaultConfigured(),
    secrets: secrets.map((s) => s.toSafeMetadata()),
  });
}

export async function createVaultSecret(req, res) {
  assertDb();
  const keyName = String(req.body?.keyName || '').trim().toUpperCase();
  const value = String(req.body?.value || '');
  const description = String(req.body?.description || '').trim().slice(0, 240);
  const environment = ['production', 'staging', 'development'].includes(req.body?.environment)
    ? req.body.environment
    : 'production';

  if (!KEY_NAME_RE.test(keyName)) {
    throw new AppError(400, 'INVALID_KEY_NAME', 'Key name must be UPPER_SNAKE_CASE (e.g. STRIPE_SECRET_KEY).');
  }
  if (!value || value.length > 4096) {
    throw new AppError(400, 'INVALID_SECRET_VALUE', 'Secret value is required (max 4096 characters).');
  }

  const existing = await VaultSecret.findOne({ keyName });
  if (existing) {
    throw new AppError(409, 'KEY_EXISTS', `Vault key ${keyName} already exists. Use Rotate to update it.`);
  }

  const encrypted = encryptSecretValue(value);
  const secret = await VaultSecret.create({
    keyName,
    description,
    environment,
    ...encrypted,
    maskedPreview: maskSecretPreview(value),
    status: 'active',
    createdBy: req.user.email,
    rotatedAt: new Date(),
  });

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'vault.created',
    targetType: 'secret',
    targetId: String(secret._id),
    targetName: secret.keyName,
    summary: `Stored encrypted secret ${secret.keyName} (${environment}) — value never exposed`,
  });

  return res.status(201).json({ secret: secret.toSafeMetadata() });
}

export async function rotateVaultSecret(req, res) {
  assertDb();
  const secret = await VaultSecret.findById(String(req.params.id || ''));
  if (!secret) throw new AppError(404, 'SECRET_NOT_FOUND', 'Vault secret not found.');
  const value = String(req.body?.value || '');
  if (!value || value.length > 4096) {
    throw new AppError(400, 'INVALID_SECRET_VALUE', 'New secret value is required.');
  }

  const encrypted = encryptSecretValue(value);
  secret.encryptedValue = encrypted.encryptedValue;
  secret.iv = encrypted.iv;
  secret.authTag = encrypted.authTag;
  secret.maskedPreview = maskSecretPreview(value);
  secret.status = 'active';
  secret.rotatedAt = new Date();
  await secret.save();

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'vault.rotated',
    targetType: 'secret',
    targetId: String(secret._id),
    targetName: secret.keyName,
    summary: `Rotated encrypted secret ${secret.keyName}`,
  });

  return res.status(200).json({ secret: secret.toSafeMetadata() });
}

export async function revokeVaultSecret(req, res) {
  assertDb();
  const secret = await VaultSecret.findById(String(req.params.id || ''));
  if (!secret) throw new AppError(404, 'SECRET_NOT_FOUND', 'Vault secret not found.');
  await VaultSecret.deleteOne({ _id: secret._id });
  await GovernedApp.updateMany({}, { $pull: { secretNames: secret.keyName } });

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'vault.revoked',
    targetType: 'secret',
    targetName: secret.keyName,
    summary: `Deleted vault key ${secret.keyName} and detached from all apps`,
  });

  return res.status(200).json({ deleted: true });
}

export async function exportEnvTemplate(_req, res) {
  assertDb();
  const secrets = await VaultSecret.find({ status: 'active' }).sort({ keyName: 1 }).lean();
  const lines = [
    '# VibeShield Vault .env.template (key names ONLY — inject values via secure runtime)',
    ...secrets.map((s) => `${s.keyName}=<INJECT_FROM_VAULT_${s.environment.toUpperCase()}>`),
  ];
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="vibeshield.env.template"');
  return res.status(200).send(lines.join('\n') + '\n');
}

// ============ SHADOW AI DIAGNOSTICS ============
export async function getShadowSample(_req, res) {
  return res.status(200).json({
    isSample: true,
    label: 'Sample corporate proxy export (fictional)',
    content: SAMPLE_SHADOW_LOG,
  });
}

export async function listShadowDiagnostics(_req, res) {
  assertDb();
  const diagnostics = await ShadowDiagnostic.find().sort({ createdAt: -1 }).limit(20).lean();
  return res.status(200).json({
    diagnostics: diagnostics.map((d) => ({ id: String(d._id), ...d })),
  });
}

export async function runShadowDiagnostic(req, res) {
  assertDb();
  const rawLogs = String(req.body?.logs || '');
  const label = String(req.body?.label || 'Network / proxy log diagnostic').trim().slice(0, 140);
  const isSample = Boolean(req.body?.isSample);

  if (!rawLogs.trim()) {
    throw new AppError(400, 'EMPTY_LOGS', 'Paste or upload CSV, JSON, or newline-delimited proxy/DNS logs.');
  }
  if (rawLogs.length > 220_000) {
    throw new AppError(413, 'LOGS_TOO_LARGE', 'Log payload exceeds the 220 KB diagnostic cap.');
  }

  const result = analyzeShadowAiLogs(rawLogs);
  const diag = await ShadowDiagnostic.create({
    label,
    ...result,
    isSample,
    createdBy: req.user.email,
  });

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'shadow.analyzed',
    targetType: 'shadow_diagnostic',
    targetId: String(diag._id),
    targetName: label,
    summary: `Analyzed ${result.totalLinesParsed} log line(s): found ${result.summary.totalApps} shadow AI/cloud app(s)${isSample ? ' (sample)' : ''}`,
  });

  return res.status(201).json({ diagnostic: { id: String(diag._id), ...diag.toObject() } });
}

export async function onboardShadowApp(req, res) {
  assertDb();
  const diag = await ShadowDiagnostic.findById(String(req.params.diagId || ''));
  if (!diag) throw new AppError(404, 'DIAGNOSTIC_NOT_FOUND', 'Shadow AI diagnostic not found.');

  const domain = String(req.body?.domain || '').trim().toLowerCase();
  const target = diag.discoveredApps.find((a) => a.domain === domain);
  if (!target) throw new AppError(404, 'SHADOW_APP_NOT_FOUND', 'Discovered domain not found in diagnostic.');

  const policy = await getOrCreatePolicy();
  const app = await GovernedApp.create({
    name: target.domain.split('.')[0] || target.platform,
    repositoryName: `${target.platform} (${target.domain})`,
    repositoryUrl: target.sampleUrl,
    ownerEmail: target.users?.[0] || 'unassigned',
    source: 'shadow_ai',
    visibility: target.publicExposure ? 'public_warning' : 'private',
    environment: 'staging',
    deploymentTarget: policy.deploymentTargetLabel,
    status: 'pending_review',
    policyGateStatus: target.riskLevel === 'critical' ? 'blocked' : 'needs_review',
    policyViolations: [
      `Discovered via Shadow AI diagnostic (${target.platform}, risk=${target.riskLevel}).`,
      ...(target.publicExposure ? ['Public internet exposure flagged — verify auth/SSO immediately.'] : []),
    ],
    allowedAiModels: policy.allowedAiModels,
    monthlyAiBudgetCents: policy.perAppAiBudgetCents,
    lastActivityAt: new Date(),
  });

  target.onboardedAppId = String(app._id);
  await diag.save();

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'app.onboarded_shadow',
    targetType: 'app',
    targetId: String(app._id),
    targetName: app.name,
    summary: `Onboarded shadow AI app ${target.domain} into review queue`,
  });

  return res.status(201).json({ app: appToDto(app) });
}

// ============ AI GATEWAY ============
export async function getAiGateway(_req, res) {
  assertDb();
  const summary = await getAiGatewaySummary();
  return res.status(200).json(summary);
}

// ============ DATA SOURCES & RLS ============
export async function listDataSources(_req, res) {
  assertDb();
  const sources = await DataSourcePolicy.find().sort({ createdAt: -1 }).lean();
  return res.status(200).json({
    sources: sources.map((s) => ({ id: String(s._id), ...s })),
  });
}

export async function createDataSource(req, res) {
  assertDb();
  const name = String(req.body?.name || '').trim();
  if (name.length < 2 || name.length > 120) {
    throw new AppError(400, 'INVALID_NAME', 'Data source name is required.');
  }
  const engine = ['postgres', 'mysql', 'bigquery', 'api'].includes(req.body?.engine)
    ? req.body.engine
    : 'postgres';
  const rawTables = Array.isArray(req.body?.approvedTables) ? req.body.approvedTables : [];
  const approvedTables = rawTables
    .map((t) => ({
      tableName: String(t.tableName || '').trim(),
      allowedColumns: Array.isArray(t.allowedColumns)
        ? t.allowedColumns.map((c) => String(c).trim()).filter((c) => SAFE_SQL_IDENT_RE.test(c)).slice(0, 40)
        : [],
      rowScopeColumn: SAFE_SQL_IDENT_RE.test(String(t.rowScopeColumn || '').trim())
        ? String(t.rowScopeColumn).trim()
        : 'tenant_id',
      accessMode: t.accessMode === 'read_write' ? 'read_write' : 'read',
    }))
    .filter((t) => SAFE_SQL_IDENT_RE.test(t.tableName))
    .slice(0, 20);

  if (approvedTables.length === 0) {
    throw new AppError(400, 'NO_VALID_TABLES', 'Supply at least one valid SQL table identifier (letters, digits, underscore).');
  }

  const doc = await DataSourcePolicy.create({
    name,
    engine,
    hostLabel: String(req.body?.hostLabel || '').trim().slice(0, 160),
    approvedTables,
    status: 'active',
    updatedBy: req.user.email,
  });

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'datasource.created',
    targetType: 'datasource',
    targetId: String(doc._id),
    targetName: doc.name,
    summary: `Approved data source ${doc.name} (${engine}, ${approvedTables.length} table rule(s))`,
  });

  return res.status(201).json({ source: { id: String(doc._id), ...doc.toObject() } });
}

export async function deleteDataSource(req, res) {
  assertDb();
  const deleted = await DataSourcePolicy.findByIdAndDelete(String(req.params.id || ''));
  if (!deleted) throw new AppError(404, 'DATASOURCE_NOT_FOUND', 'Data source policy not found.');
  await GovernedApp.updateMany({}, { $pull: { dataSourceIds: deleted._id } });

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'datasource.deleted',
    targetType: 'datasource',
    targetName: deleted.name,
    summary: `Removed approved data source ${deleted.name}`,
  });

  return res.status(200).json({ deleted: true });
}

export async function exportRlsSql(req, res) {
  assertDb();
  const doc = await DataSourcePolicy.findById(String(req.params.id || '')).lean();
  if (!doc) throw new AppError(404, 'DATASOURCE_NOT_FOUND', 'Data source policy not found.');

  const roleName = `vs_app_${doc.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`;
  const blocks = [
    `-- VibeShield Generated Postgres Least-Privilege & RLS Policy`,
    `-- Data source: ${doc.name} (${doc.hostLabel || 'internal'})`,
    `DO $$ BEGIN CREATE ROLE ${roleName} NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
    '',
  ];

  for (const t of doc.approvedTables) {
    const cols = t.allowedColumns.length > 0 ? t.allowedColumns.join(', ') : '*';
    const grantPriv = t.accessMode === 'read_write' ? 'SELECT, INSERT, UPDATE' : 'SELECT';
    blocks.push(`-- Table: ${t.tableName} (${t.accessMode})`);
    blocks.push(`ALTER TABLE public.${t.tableName} ENABLE ROW LEVEL SECURITY;`);
    if (cols === '*') {
      blocks.push(`GRANT ${grantPriv} ON public.${t.tableName} TO ${roleName};`);
    } else {
      blocks.push(`GRANT ${grantPriv} (${cols}) ON public.${t.tableName} TO ${roleName};`);
    }
    blocks.push(
      `CREATE POLICY vs_${t.tableName}_scope ON public.${t.tableName} FOR SELECT TO ${roleName}`,
      `  USING (${t.rowScopeColumn} = current_setting('app.current_tenant', true));`,
      ''
    );
  }

  res.setHeader('Content-Type', 'application/sql; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="rls-${roleName}.sql"`);
  return res.status(200).send(blocks.join('\n'));
}

export const shadowBodyParser = express.json({ limit: '256kb' });
