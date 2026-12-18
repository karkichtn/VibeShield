import crypto from 'node:crypto';
import { isDatabaseConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { AppApiKey } from '../models/AppApiKey.js';
import { AppMonitor } from '../models/AppMonitor.js';
import { DataSourcePolicy } from '../models/DataSourcePolicy.js';
import { GovernedApp } from '../models/GovernedApp.js';
import { HostedAppBundle } from '../models/HostedAppBundle.js';
import { Incident } from '../models/Incident.js';
import { IngestToken } from '../models/IngestToken.js';
import { Session } from '../models/Session.js';
import { ShadowDiagnostic } from '../models/ShadowDiagnostic.js';
import { User } from '../models/User.js';
import { WebhookEvent } from '../models/WebhookEvent.js';
import { logAuditEvent } from '../services/auditService.js';
import { executeScopedDataQuery, getSandboxSchemaSummary } from '../services/dataProxyService.js';
import { injectSafeRuntimeContext, SAMPLE_VENDOR_PORTAL_HTML } from '../services/hostedAppService.js';
import { authenticateAppApiKey, proxyLlmRequest } from '../services/llmProxyService.js';
import { runMonitorCheck, triageIncidentWithGemini, validateMonitorUrl } from '../services/monitorService.js';
import { buildDependencyPatchPlan, openGitHubPatchPr } from '../services/patchPrService.js';
import { analyzeShadowAiLogs } from '../services/shadowAiService.js';
import { AppError } from '../utils/AppError.js';
import { generateSessionToken, hashPassword, hashToken } from '../utils/cryptoBox.js';
import { verifyGitHubSignature } from '../utils/webhookVerify.js';

function assertDb() {
  if (!isDatabaseConnected()) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'MongoDB connection is required for runtime plane operations.');
  }
}

// ============ 1. PER-APP AI PROXY KEYS & LIVE PROXY ============
export async function listAppApiKeys(_req, res) {
  assertDb();
  const keys = await AppApiKey.find().sort({ createdAt: -1 });
  return res.status(200).json({ keys: keys.map((k) => k.toSafe()) });
}

export async function createAppApiKey(req, res) {
  assertDb();
  const label = String(req.body?.label || '').trim();
  const appId = String(req.body?.appId || '').trim();
  const vaultKeyName = String(req.body?.vaultKeyName || '').trim().toUpperCase();
  if (label.length < 2 || label.length > 100) {
    throw new AppError(400, 'INVALID_LABEL', 'Key label must be 2–100 characters.');
  }
  const app = await GovernedApp.findById(appId);
  if (!app) throw new AppError(404, 'APP_NOT_FOUND', 'Select a valid governed app.');

  const rawKey = `vs_app_${crypto.randomBytes(24).toString('hex')}`;
  const keyPrefix = `${rawKey.slice(0, 14)}…`;
  const allowedModels = Array.isArray(req.body?.allowedModels) && req.body.allowedModels.length > 0
    ? req.body.allowedModels.map((m) => String(m).trim()).filter(Boolean)
    : app.allowedAiModels;

  const doc = await AppApiKey.create({
    label,
    keyPrefix,
    keyHash: hashToken(rawKey),
    appId: app._id,
    appName: app.name,
    vaultKeyName,
    allowedModels,
    status: 'active',
    createdBy: req.user.email,
  });

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'ai.key_created',
    targetType: 'app',
    targetId: String(app._id),
    targetName: app.name,
    summary: `Issued AI Proxy key ${keyPrefix} for ${app.name}${vaultKeyName ? ` (Vault: ${vaultKeyName})` : ''}`,
  });

  return res.status(201).json({ rawKey, key: doc.toSafe() });
}

export async function revokeAppApiKey(req, res) {
  assertDb();
  const key = await AppApiKey.findById(String(req.params.id || ''));
  if (!key) throw new AppError(404, 'KEY_NOT_FOUND', 'App API key not found.');
  key.status = 'revoked';
  await key.save();

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'ai.key_revoked',
    targetType: 'app',
    targetName: key.appName,
    summary: `Revoked AI Proxy key ${key.keyPrefix}`,
  });

  return res.status(200).json({ key: key.toSafe() });
}

export async function handleProxyLlmChat(req, res) {
  assertDb();
  const auth = req.get('Authorization') || '';
  const rawKey = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const { keyDoc, app } = await authenticateAppApiKey(rawKey);
  const result = await proxyLlmRequest({
    keyDoc,
    app,
    model: req.body?.model,
    prompt: req.body?.prompt,
    systemInstruction: req.body?.systemInstruction,
    actorEmail: `app:${app.name}`,
  });
  return res.status(200).json(result);
}

// ============ 2. LIVE ROW-SCOPED DATA PROXY ============
export async function getDataSandboxSchema(_req, res) {
  return res.status(200).json(getSandboxSchemaSummary());
}

export async function handleDataProxyQuery(req, res) {
  assertDb();
  const sourceId = String(req.params.sourceId || '');
  const policyDoc = await DataSourcePolicy.findById(sourceId).lean();
  if (!policyDoc) throw new AppError(404, 'DATASOURCE_NOT_FOUND', 'Data source policy not found.');

  let actorEmail = req.user?.email || 'anonymous';
  if (!req.user) {
    const auth = req.get('Authorization') || '';
    const rawKey = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const { app } = await authenticateAppApiKey(rawKey);
    actorEmail = `app:${app.name}`;
  }

  try {
    const result = executeScopedDataQuery(policyDoc, {
      table: req.body?.table,
      columns: req.body?.columns,
      tenantId: req.body?.tenantId,
      limit: req.body?.limit,
    });
    await logAuditEvent({
      user: req.user ? req.user.toPublic() : { email: actorEmail, role: 'app' },
      action: 'data_proxy.query_allowed',
      targetType: 'datasource',
      targetName: policyDoc.name,
      summary: `Executed RLS query on ${policyDoc.name}.${result.table} (${result.rowScope.column}=${result.rowScope.value}, ${result.rowCount} row(s))`,
    });
    return res.status(200).json(result);
  } catch (err) {
    await logAuditEvent({
      user: req.user ? req.user.toPublic() : { email: actorEmail, role: 'app' },
      action: 'data_proxy.query_denied',
      targetType: 'datasource',
      targetName: policyDoc.name,
      summary: `Blocked query on ${policyDoc.name}: ${err.message}`,
    });
    throw err;
  }
}

// ============ 3. PRIVATE-APP AUTH GATE & HOSTED SANDBOX RUNTIME ============
export async function listHostedApps(_req, res) {
  assertDb();
  const bundles = await HostedAppBundle.find().sort({ updatedAt: -1 });
  return res.status(200).json({ bundles: bundles.map((b) => b.toMeta()) });
}

export async function getHostedSampleTemplate(_req, res) {
  return res.status(200).json({ isSample: true, htmlContent: SAMPLE_VENDOR_PORTAL_HTML });
}

export async function publishHostedApp(req, res) {
  assertDb();
  const appId = String(req.body?.appId || '');
  const slug = String(req.body?.slug || '').trim().toLowerCase();
  const title = String(req.body?.title || '').trim();
  const htmlContent = String(req.body?.htmlContent || '');
  const isSample = Boolean(req.body?.isSample);

  if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(slug)) {
    throw new AppError(400, 'INVALID_SLUG', 'Slug must be lowercase letters, numbers, and hyphens (3–50 chars).');
  }
  const app = await GovernedApp.findById(appId);
  if (!app) throw new AppError(404, 'APP_NOT_FOUND', 'Linked governed app not found.');
  if (!htmlContent.trim() || htmlContent.length > 120_000) {
    throw new AppError(400, 'INVALID_BUNDLE', 'Provide HTML bundle content (max 120 KB).');
  }

  const bundle = await HostedAppBundle.findOneAndUpdate(
    { slug },
    {
      $set: {
        appId: app._id,
        title: title || app.name,
        htmlContent,
        allowedRoles: Array.isArray(req.body?.allowedRoles) && req.body.allowedRoles.length > 0
          ? req.body.allowedRoles
          : ['admin', 'reviewer', 'builder'],
        isSample,
        publishedBy: req.user.email,
      },
    },
    { upsert: true, new: true }
  );

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'hosted.published',
    targetType: 'app',
    targetId: String(app._id),
    targetName: app.name,
    summary: `Published gated static bundle /live/${slug} (private auth enforced)`,
  });

  return res.status(201).json({ bundle: bundle.toMeta() });
}

export async function renderHostedApp(req, res) {
  assertDb();
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const bundle = await HostedAppBundle.findOne({ slug });
  if (!bundle) throw new AppError(404, 'HOSTED_APP_NOT_FOUND', 'No hosted app bundle found for this slug.');

  const app = await GovernedApp.findById(bundle.appId);
  if (!app) throw new AppError(404, 'APP_NOT_FOUND', 'Linked governed app missing.');
  if (app.status === 'blocked' || app.status === 'archived') {
    throw new AppError(403, 'APP_BLOCKED', `App "${app.name}" is ${app.status} by governance policy.`);
  }
  if (!bundle.allowedRoles.includes(req.user.role)) {
    throw new AppError(403, 'ROLE_DENIED', `Your role (${req.user.role}) cannot access /live/${slug}.`);
  }

  bundle.accessCount = (bundle.accessCount || 0) + 1;
  bundle.lastAccessedAt = new Date();
  await bundle.save();

  const html = injectSafeRuntimeContext(bundle.htmlContent, {
    appName: app.name,
    userEmail: req.user.email,
    userRole: req.user.role,
    environment: app.environment,
    secretKeyCount: (app.secretNames || []).length,
    secretNames: app.secretNames || [],
  });

  return res.status(200).json({
    bundle: bundle.toMeta(),
    appStatus: app.status,
    visibility: app.visibility,
    renderedHtml: html,
  });
}

// ============ 4. MONITORS & INCIDENT AUTO-TRIAGE ============
export async function listMonitors(_req, res) {
  assertDb();
  const [monitors, incidents] = await Promise.all([
    AppMonitor.find().sort({ createdAt: -1 }).lean(),
    Incident.find().sort({ openedAt: -1 }).limit(40).lean(),
  ]);
  return res.status(200).json({
    monitors: monitors.map((m) => ({ id: String(m._id), ...m })),
    incidents: incidents.map((i) => ({ id: String(i._id), ...i })),
  });
}

export async function createMonitor(req, res) {
  assertDb();
  const name = String(req.body?.name || '').trim();
  if (name.length < 2 || name.length > 120) {
    throw new AppError(400, 'INVALID_NAME', 'Monitor name must be 2–120 characters.');
  }
  const targetUrl = validateMonitorUrl(req.body?.targetUrl);
  const monitor = await AppMonitor.create({
    name,
    targetUrl,
    appId: /^[a-f0-9]{24}$/i.test(String(req.body?.appId || '')) ? req.body.appId : null,
    enabled: req.body?.enabled !== false,
    createdBy: req.user.email,
  });
  await runMonitorCheck(monitor).catch(() => {});

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'monitor.created',
    targetType: 'monitor',
    targetName: monitor.name,
    summary: `Added uptime monitor for ${monitor.name} (${monitor.targetUrl})`,
  });

  return res.status(201).json({ monitor: { id: String(monitor._id), ...monitor.toObject() } });
}

export async function checkMonitorNow(req, res) {
  assertDb();
  const monitor = await AppMonitor.findById(String(req.params.id || ''));
  if (!monitor) throw new AppError(404, 'MONITOR_NOT_FOUND', 'Monitor not found.');
  const sample = await runMonitorCheck(monitor);
  return res.status(200).json({ sample, monitor: { id: String(monitor._id), ...monitor.toObject() } });
}

export async function deleteMonitor(req, res) {
  assertDb();
  const deleted = await AppMonitor.findByIdAndDelete(String(req.params.id || ''));
  if (!deleted) throw new AppError(404, 'MONITOR_NOT_FOUND', 'Monitor not found.');
  return res.status(200).json({ deleted: true });
}

export async function triageIncident(req, res) {
  assertDb();
  const incident = await Incident.findById(String(req.params.id || ''));
  if (!incident) throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found.');
  const triage = await triageIncidentWithGemini(incident);
  incident.triage = triage;
  await incident.save();

  await logAuditEvent({
    user: req.user.toPublic(),
    action: 'incident.triaged',
    targetType: 'incident',
    targetName: incident.monitorName,
    summary: `Generated Gemini root-cause triage for incident on ${incident.monitorName}`,
  });

  return res.status(200).json({ incident: { id: String(incident._id), ...incident.toObject() } });
}

export async function resolveIncident(req, res) {
  assertDb();
  const incident = await Incident.findById(String(req.params.id || ''));
  if (!incident) throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found.');
  incident.status = 'resolved';
  incident.resolvedAt = new Date();
  incident.resolvedBy = req.user.email;
  await incident.save();
  return res.status(200).json({ incident: { id: String(incident._id), ...incident.toObject() } });
}

// ============ 5. AUTO-PATCH PR & GITHUB WEBHOOK ============
export async function handleAppPatchPr(req, res) {
  assertDb();
  const app = await GovernedApp.findById(String(req.params.id || ''));
  if (!app) throw new AppError(404, 'APP_NOT_FOUND', 'Governed app not found.');
  const mode = req.body?.mode === 'create_pr' ? 'create_pr' : 'preview';
  const plan = buildDependencyPatchPlan(app);

  if (mode === 'create_pr') {
    const pr = await openGitHubPatchPr(app, plan);
    await logAuditEvent({
      user: req.user.toPublic(),
      action: 'app.patch_pr_opened',
      targetType: 'app',
      targetName: app.name,
      summary: `Opened auto-patch PR #${pr.prNumber} on ${app.name}`,
    });
    return res.status(201).json({ plan, pr });
  }
  return res.status(200).json({ plan });
}

export async function handleGitHubWebhook(req, res) {
  assertDb();
  if (!env.githubWebhookSecret) {
    throw new AppError(503, 'WEBHOOK_SECRET_MISSING', 'Set GITHUB_WEBHOOK_SECRET in server/.env to enable webhook verification.');
  }
  const sig = req.get('X-Hub-Signature-256') || '';
  const eventType = String(req.get('X-GitHub-Event') || 'unknown').slice(0, 60);
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));

  const verified = verifyGitHubSignature(rawBody, sig, env.githubWebhookSecret);
  if (!verified) {
    await WebhookEvent.create({
      eventType,
      verified: false,
      policyGateStatus: 'rejected_signature',
      note: 'HMAC-SHA256 signature verification failed.',
    });
    throw new AppError(401, 'INVALID_SIGNATURE', 'Invalid GitHub webhook signature.');
  }

  const repoName = String(req.body?.repository?.full_name || '');
  const repoUrl = String(req.body?.repository?.html_url || '');
  const branch = String(req.body?.ref || req.body?.pull_request?.head?.ref || '').replace(/^refs\/heads\//, '');
  const commitSha = String(req.body?.after || req.body?.pull_request?.head?.sha || '').slice(0, 40);

  const evt = await WebhookEvent.create({
    eventType,
    repositoryName: repoName,
    repositoryUrl: repoUrl,
    branch,
    commitSha,
    verified: true,
    policyGateStatus: 'accepted',
    note: `Verified ${eventType} event received — ready for CI gate enforcement.`,
  });

  await logAuditEvent({
    action: 'webhook.github_verified',
    targetType: 'webhook',
    targetName: repoName || eventType,
    summary: `Verified GitHub ${eventType} webhook on ${repoName}@${branch}`,
  });

  return res.status(202).json({ accepted: true, eventId: String(evt._id), verified: true });
}

export async function listWebhookEvents(_req, res) {
  assertDb();
  const events = await WebhookEvent.find().sort({ createdAt: -1 }).limit(30).lean();
  return res.status(200).json({
    webhookConfigured: Boolean(env.githubWebhookSecret),
    events: events.map((e) => ({ id: String(e._id), ...e })),
  });
}

// ============ 6. SHADOW AI LIVE STREAM INGEST ============
export async function listIngestTokens(_req, res) {
  assertDb();
  const tokens = await IngestToken.find().sort({ createdAt: -1 }).lean();
  return res.status(200).json({
    tokens: tokens.map((t) => ({
      id: String(t._id),
      label: t.label,
      tokenPrefix: t.tokenPrefix,
      status: t.status,
      eventsIngested: t.eventsIngested,
      lastUsedAt: t.lastUsedAt,
      createdAt: t.createdAt,
    })),
  });
}

export async function createIngestToken(req, res) {
  assertDb();
  const label = String(req.body?.label || '').trim() || 'Corporate DNS / Proxy Agent';
  const rawToken = `vs_ing_${crypto.randomBytes(20).toString('hex')}`;
  const doc = await IngestToken.create({
    label: label.slice(0, 100),
    tokenPrefix: `${rawToken.slice(0, 14)}…`,
    tokenHash: hashToken(rawToken),
    status: 'active',
    createdBy: req.user.email,
  });
  return res.status(201).json({
    rawToken,
    token: { id: String(doc._id), label: doc.label, tokenPrefix: doc.tokenPrefix, status: doc.status },
  });
}

export async function revokeIngestToken(req, res) {
  assertDb();
  const doc = await IngestToken.findByIdAndUpdate(String(req.params.id || ''), { status: 'revoked' }, { new: true });
  if (!doc) throw new AppError(404, 'TOKEN_NOT_FOUND', 'Ingest token not found.');
  return res.status(200).json({ revoked: true });
}

export async function handleShadowIngest(req, res) {
  assertDb();
  const raw = String(req.get('X-VibeShield-Ingest-Key') || '').trim();
  if (!raw.startsWith('vs_ing_')) throw new AppError(401, 'INVALID_INGEST_KEY', 'Provide X-VibeShield-Ingest-Key.');
  const tokDoc = await IngestToken.findOne({ tokenHash: hashToken(raw), status: 'active' });
  if (!tokDoc) throw new AppError(401, 'INGEST_KEY_REVOKED', 'Ingest token invalid or revoked.');

  const events = Array.isArray(req.body?.events) ? req.body.events.slice(0, 500) : [];
  if (events.length === 0) throw new AppError(400, 'EMPTY_EVENTS', 'Supply events array: [{ user, url }].');

  const parsed = analyzeShadowAiLogs(JSON.stringify(events));
  let liveDiag = await ShadowDiagnostic.findOne({ label: 'Live Network Stream' });
  if (!liveDiag) {
    liveDiag = await ShadowDiagnostic.create({
      label: 'Live Network Stream',
      sourceFormat: 'json',
      isSample: false,
      createdBy: tokDoc.label,
      ...parsed,
    });
  } else {
    const merged = new Map(liveDiag.discoveredApps.map((a) => [a.domain, { ...a.toObject() }]));
    for (const incoming of parsed.discoveredApps) {
      const prev = merged.get(incoming.domain);
      if (!prev) merged.set(incoming.domain, incoming);
      else {
        prev.requestCount += incoming.requestCount;
        prev.users = [...new Set([...(prev.users || []), ...(incoming.users || [])])].slice(0, 25);
      }
    }
    const list = [...merged.values()];
    liveDiag.discoveredApps = list;
    liveDiag.totalLinesParsed = (liveDiag.totalLinesParsed || 0) + parsed.totalLinesParsed;
    liveDiag.summary = {
      totalApps: list.length,
      criticalCount: list.filter((a) => a.riskLevel === 'critical').length,
      highCount: list.filter((a) => a.riskLevel === 'high').length,
      mediumCount: list.filter((a) => a.riskLevel === 'medium').length,
      lowCount: list.filter((a) => a.riskLevel === 'low').length,
      publicRiskCount: list.filter((a) => a.publicExposure).length,
    };
    await liveDiag.save();
  }

  tokDoc.eventsIngested = (tokDoc.eventsIngested || 0) + events.length;
  tokDoc.lastUsedAt = new Date();
  await tokDoc.save();

  return res.status(202).json({
    ingested: events.length,
    totalShadowApps: liveDiag.summary.totalApps,
    diagnosticId: String(liveDiag._id),
  });
}

// ============ 7. OIDC / OAUTH SSO ADAPTER ============
const oidcStates = new Map();

export function isOidcConfigured() {
  return Boolean(env.oidcIssuer && env.oidcClientId && env.oidcClientSecret && env.oidcRedirectUri);
}

export async function getSsoStatus(_req, res) {
  return res.status(200).json({
    configured: isOidcConfigured(),
    issuer: isOidcConfigured() ? env.oidcIssuer : null,
    redirectUri: env.oidcRedirectUri || null,
    requiredEnvVars: ['OIDC_ISSUER', 'OIDC_CLIENT_ID', 'OIDC_CLIENT_SECRET', 'OIDC_REDIRECT_URI'],
  });
}

export async function startSsoLogin(_req, res) {
  if (!isOidcConfigured()) {
    throw new AppError(
      503,
      'OIDC_NOT_CONFIGURED',
      'Set OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, and OIDC_REDIRECT_URI in server/.env to enable corporate SSO.'
    );
  }
  const discRes = await fetch(`${env.oidcIssuer}/.well-known/openid-configuration`);
  if (!discRes.ok) throw new AppError(502, 'OIDC_DISCOVERY_FAILED', 'Failed to fetch IdP OpenID configuration.');
  const disc = await discRes.json();
  const state = crypto.randomBytes(16).toString('hex');
  oidcStates.set(state, Date.now() + 10 * 60 * 1000);

  const authUrl = new URL(disc.authorization_endpoint);
  authUrl.searchParams.set('client_id', env.oidcClientId);
  authUrl.searchParams.set('redirect_uri', env.oidcRedirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  return res.redirect(302, authUrl.toString());
}

export async function handleSsoCallback(req, res) {
  assertDb();
  if (!isOidcConfigured()) throw new AppError(503, 'OIDC_NOT_CONFIGURED', 'OIDC SSO is not configured.');
  const state = String(req.query.state || '');
  const code = String(req.query.code || '');
  const exp = oidcStates.get(state);
  oidcStates.delete(state);
  if (!exp || exp < Date.now() || !code) {
    throw new AppError(400, 'INVALID_SSO_STATE', 'SSO state expired or invalid.');
  }

  const disc = await (await fetch(`${env.oidcIssuer}/.well-known/openid-configuration`)).json();
  const tokenRes = await fetch(disc.token_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: env.oidcRedirectUri,
      client_id: env.oidcClientId,
      client_secret: env.oidcClientSecret,
    }),
  });
  if (!tokenRes.ok) throw new AppError(502, 'OIDC_TOKEN_EXCHANGE_FAILED', 'IdP token exchange failed.');
  const tokens = await tokenRes.json();
  const infoRes = await fetch(disc.userinfo_endpoint, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!infoRes.ok) throw new AppError(502, 'OIDC_USERINFO_FAILED', 'Failed to read IdP user profile.');
  const profile = await infoRes.json();
  const email = String(profile.email || '').trim().toLowerCase();
  if (!email) throw new AppError(400, 'OIDC_EMAIL_MISSING', 'IdP did not return an email claim.');

  let user = await User.findOne({ email });
  if (!user) {
    const count = await User.countDocuments();
    user = await User.create({
      email,
      name: String(profile.name || email.split('@')[0]).slice(0, 120),
      passwordHash: await hashPassword(crypto.randomBytes(32).toString('hex')),
      role: count === 0 ? 'admin' : 'builder',
      status: 'active',
      lastLoginAt: new Date(),
    });
  } else if (user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_REVOKED', 'This account has been offboarded.');
  }

  const { rawToken, tokenHash } = generateSessionToken();
  await Session.create({
    tokenHash,
    userId: user._id,
    userAgent: 'OIDC-SSO',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  const redirect = new URL(env.oidcPostLoginUrl);
  redirect.hash = `sso_session=${rawToken}`;
  return res.redirect(302, redirect.toString());
}
