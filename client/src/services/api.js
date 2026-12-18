const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const SESSION_KEY = 'vibeshield_session';

export function getStoredSessionToken() {
  try {
    return localStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredSessionToken(token) {
  try {
    if (token) localStorage.setItem(SESSION_KEY, token);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const sessionToken = getStoredSessionToken();
  let response;

  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(sessionToken ? { 'X-VibeShield-Session': sessionToken } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Could not reach the VibeShield API server. Verify the backend is online and API URL configuration is correct.'
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const err = payload?.error || {};
    throw new ApiError(
      response.status,
      err.code || 'REQUEST_FAILED',
      err.message || `Request failed with HTTP ${response.status}.`
    );
  }

  return payload;
}

async function downloadFile(path, fallbackFilename) {
  const url = `${API_BASE}${path}`;
  const sessionToken = getStoredSessionToken();
  const res = await fetch(url, {
    method: 'GET',
    headers: sessionToken ? { 'X-VibeShield-Session': sessionToken } : {},
  });
  if (!res.ok) {
    let msg = `Download failed (HTTP ${res.status}).`;
    try {
      const body = await res.json();
      if (body?.error?.message) msg = body.error.message;
    } catch {
      // ignore
    }
    throw new ApiError(res.status, 'DOWNLOAD_FAILED', msg);
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : fallbackFilename;
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export const api = {
  getHealth: () => request('/health', { method: 'GET' }),

  // Public/token-isolated scans
  createScan: (repoUrl) => request('/scans', { method: 'POST', body: JSON.stringify({ repoUrl }) }),
  getScan: (accessToken) => request(`/scans/${encodeURIComponent(accessToken)}`, { method: 'GET' }),
  getHistory: (tokens) => {
    if (!tokens || tokens.length === 0) return Promise.resolve({ scans: [] });
    return request('/scans/history', {
      method: 'GET',
      headers: { 'X-VibeShield-Tokens': tokens.join(',') },
    });
  },
  deleteScan: (accessToken) => request(`/scans/${encodeURIComponent(accessToken)}`, { method: 'DELETE' }),
  analyzeScan: (accessToken, force = false) =>
    request(`/scans/${encodeURIComponent(accessToken)}/analyze`, {
      method: 'POST',
      body: JSON.stringify({ force }),
    }),

  // Workspace Auth, RBAC & Audit
  authBootstrap: () => request('/auth/bootstrap', { method: 'GET' }),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  getMe: () => request('/auth/me', { method: 'GET' }),
  listMembers: () => request('/auth/members', { method: 'GET' }),
  updateMemberRole: (id, role) =>
    request(`/auth/members/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  revokeMember: (id) => request(`/auth/members/${encodeURIComponent(id)}/revoke`, { method: 'POST' }),
  restoreMember: (id) => request(`/auth/members/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  listAudit: (action = '') =>
    request(`/auth/audit${action ? `?action=${encodeURIComponent(action)}` : ''}`, { method: 'GET' }),

  // Control Plane Overview & Policies
  getGovernanceOverview: () => request('/governance/overview', { method: 'GET' }),
  getPolicies: () => request('/policies', { method: 'GET' }),
  updatePolicies: (payload) => request('/policies', { method: 'PATCH', body: JSON.stringify(payload) }),

  // Governed Apps & Review Queue
  listApps: (status = '') => request(`/apps${status ? `?status=${encodeURIComponent(status)}` : ''}`, { method: 'GET' }),
  createApp: (payload) => request('/apps', { method: 'POST', body: JSON.stringify(payload) }),
  updateApp: (id, payload) =>
    request(`/apps/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  reviewApp: (id, decision, note = '') =>
    request(`/apps/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, note }),
    }),
  archiveStaleApps: () => request('/apps/archive-stale', { method: 'POST' }),
  downloadAppCi: (id, name) =>
    downloadFile(`/apps/${encodeURIComponent(id)}/export-ci`, `vibeshield-gate-${name}.yml`),

  // Secrets Vault
  listVault: () => request('/vault', { method: 'GET' }),
  createSecret: (payload) => request('/vault', { method: 'POST', body: JSON.stringify(payload) }),
  rotateSecret: (id, value) =>
    request(`/vault/${encodeURIComponent(id)}/rotate`, { method: 'POST', body: JSON.stringify({ value }) }),
  deleteSecret: (id) => request(`/vault/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  downloadEnvTemplate: () => downloadFile('/vault/env-template', 'vibeshield.env.template'),

  // Shadow AI Diagnostics
  getShadowSample: () => request('/shadow/sample', { method: 'GET' }),
  listShadowDiagnostics: () => request('/shadow', { method: 'GET' }),
  runShadowDiagnostic: (payload) =>
    request('/shadow/analyze', { method: 'POST', body: JSON.stringify(payload) }),
  onboardShadowApp: (diagId, domain) =>
    request(`/shadow/${encodeURIComponent(diagId)}/onboard`, {
      method: 'POST',
      body: JSON.stringify({ domain }),
    }),

  // Central AI Gateway
  getAiGateway: () => request('/ai-gateway', { method: 'GET' }),

  // Data Sources & Postgres RLS SQL
  listDataSources: () => request('/datasources', { method: 'GET' }),
  createDataSource: (payload) => request('/datasources', { method: 'POST', body: JSON.stringify(payload) }),
  deleteDataSource: (id) => request(`/datasources/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  downloadRlsSql: (id, name) => downloadFile(`/datasources/${encodeURIComponent(id)}/rls-sql`, `rls-${name}.sql`),

  // Runtime Plane: AI Proxy Keys & Reverse Proxy
  listAppKeys: () => request('/ai-gateway/keys', { method: 'GET' }),
  createAppKey: (payload) => request('/ai-gateway/keys', { method: 'POST', body: JSON.stringify(payload) }),
  revokeAppKey: (id) => request(`/ai-gateway/keys/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  proxyLlmChat: (rawAppKey, payload) =>
    request('/proxy/llm/chat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rawAppKey}` },
      body: JSON.stringify(payload),
    }),

  // Runtime Plane: Live Row-Scoped Data Proxy
  getDataSandboxSchema: () => request('/data-proxy/schema', { method: 'GET' }),
  queryDataProxy: (sourceId, payload) =>
    request(`/data-proxy/${encodeURIComponent(sourceId)}/query`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Runtime Plane: Private-App Auth Gate & Hosted Sandbox
  listHostedApps: () => request('/hosted-apps', { method: 'GET' }),
  getHostedSampleTemplate: () => request('/hosted-apps/sample-template', { method: 'GET' }),
  publishHostedApp: (payload) => request('/hosted-apps', { method: 'POST', body: JSON.stringify(payload) }),
  renderHostedApp: (slug) => request(`/hosted-apps/${encodeURIComponent(slug)}/render`, { method: 'GET' }),

  // Runtime Plane: Uptime Monitors, Incidents & Webhooks
  listMonitors: () => request('/monitors', { method: 'GET' }),
  createMonitor: (payload) => request('/monitors', { method: 'POST', body: JSON.stringify(payload) }),
  checkMonitorNow: (id) => request(`/monitors/${encodeURIComponent(id)}/check`, { method: 'POST' }),
  deleteMonitor: (id) => request(`/monitors/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  triageIncident: (id) => request(`/incidents/${encodeURIComponent(id)}/triage`, { method: 'POST' }),
  resolveIncident: (id) => request(`/incidents/${encodeURIComponent(id)}/resolve`, { method: 'POST' }),
  listWebhookEvents: () => request('/webhooks/events', { method: 'GET' }),
  patchAppPr: (id, mode = 'preview') =>
    request(`/apps/${encodeURIComponent(id)}/patch-pr`, {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),

  // Runtime Plane: Shadow AI Streaming Ingest Tokens
  listIngestTokens: () => request('/shadow/ingest-tokens', { method: 'GET' }),
  createIngestToken: (label) =>
    request('/shadow/ingest-tokens', { method: 'POST', body: JSON.stringify({ label }) }),
  revokeIngestToken: (id) => request(`/shadow/ingest-tokens/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Runtime Plane: OIDC SSO Status
  getSsoStatus: () => request('/auth/sso/status', { method: 'GET' }),
};
