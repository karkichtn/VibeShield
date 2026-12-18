import { Router } from 'express';
import {
  checkMonitorNow,
  createAppApiKey,
  createIngestToken,
  createMonitor,
  deleteMonitor,
  getDataSandboxSchema,
  getHostedSampleTemplate,
  getSsoStatus,
  handleAppPatchPr,
  handleDataProxyQuery,
  handleGitHubWebhook,
  handleProxyLlmChat,
  handleShadowIngest,
  handleSsoCallback,
  listAppApiKeys,
  listHostedApps,
  listIngestTokens,
  listMonitors,
  listWebhookEvents,
  publishHostedApp,
  renderHostedApp,
  resolveIncident,
  revokeAppApiKey,
  revokeIngestToken,
  startSsoLogin,
  triageIncident,
} from '../controllers/runtimeController.js';
import { attachOptionalAuth, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// AI Proxy Keys & Live Reverse Proxy (app-key authenticated)
router.get('/ai-gateway/keys', requireAuth, listAppApiKeys);
router.post('/ai-gateway/keys', requireAuth, requireRole('admin', 'reviewer'), createAppApiKey);
router.delete('/ai-gateway/keys/:id', requireAuth, requireRole('admin', 'reviewer'), revokeAppApiKey);
router.post('/proxy/llm/chat', handleProxyLlmChat);

// Live Row-Scoped Data Proxy (embedded SQLite sandbox enforcing policy)
router.get('/data-proxy/schema', requireAuth, getDataSandboxSchema);
router.post('/data-proxy/:sourceId/query', attachOptionalAuth, handleDataProxyQuery);

// Private-App Auth Gate & Safe Hosted Static Apps
router.get('/hosted-apps', requireAuth, listHostedApps);
router.get('/hosted-apps/sample-template', requireAuth, getHostedSampleTemplate);
router.post('/hosted-apps', requireAuth, requireRole('admin', 'reviewer'), publishHostedApp);
router.get('/hosted-apps/:slug/render', requireAuth, renderHostedApp);

// Uptime Monitors & Gemini Incident Auto-Triage
router.get('/monitors', requireAuth, listMonitors);
router.post('/monitors', requireAuth, requireRole('admin', 'reviewer'), createMonitor);
router.post('/monitors/:id/check', requireAuth, checkMonitorNow);
router.delete('/monitors/:id', requireAuth, requireRole('admin'), deleteMonitor);
router.post('/incidents/:id/triage', requireAuth, requireRole('admin', 'reviewer'), triageIncident);
router.post('/incidents/:id/resolve', requireAuth, requireRole('admin', 'reviewer'), resolveIncident);

// Auto-Patch PR generator & GitHub Webhook gate
router.post('/apps/:id/patch-pr', requireAuth, requireRole('admin', 'reviewer'), handleAppPatchPr);
router.get('/webhooks/events', requireAuth, listWebhookEvents);
router.post('/webhooks/github', handleGitHubWebhook);

// Live Shadow AI Streaming Ingestion
router.get('/shadow/ingest-tokens', requireAuth, listIngestTokens);
router.post('/shadow/ingest-tokens', requireAuth, requireRole('admin'), createIngestToken);
router.delete('/shadow/ingest-tokens/:id', requireAuth, requireRole('admin'), revokeIngestToken);
router.post('/shadow/ingest', handleShadowIngest);

// Standard OIDC / OAuth SSO adapter
router.get('/auth/sso/status', getSsoStatus);
router.get('/auth/sso/start', startSsoLogin);
router.get('/auth/sso/callback', handleSsoCallback);

export default router;
