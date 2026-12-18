import { GoogleGenAI, Type } from '@google/genai';
import { isDatabaseConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { AppMonitor } from '../models/AppMonitor.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { redactEvidence } from '../utils/redactor.js';

const LOCAL_ALLOWLIST = new Set(['127.0.0.1:5001', 'localhost:5001']);
const PRIVATE_IP_RE = /^(?:10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[0-1])\.|0\.|::1|\[::1\])/;

export function validateMonitorUrl(rawUrl) {
  let u;
  try {
    u = new URL(String(rawUrl || '').trim());
  } catch {
    throw new AppError(400, 'INVALID_MONITOR_URL', 'Enter a valid HTTP/HTTPS health check URL.');
  }

  if (LOCAL_ALLOWLIST.has(u.host) && u.protocol === 'http:') {
    return u.toString();
  }
  if (u.protocol !== 'https:') {
    throw new AppError(
      400,
      'MONITOR_URL_POLICY',
      'Monitor targets must use HTTPS (except local VibeShield self-check http://127.0.0.1:5001/api/health).'
    );
  }
  if (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || PRIVATE_IP_RE.test(u.hostname)) {
    throw new AppError(400, 'MONITOR_SSRF_BLOCKED', 'Private/internal IP targets are blocked by SSRF policy.');
  }
  return u.toString();
}

export async function runMonitorCheck(monitor) {
  const t0 = Date.now();
  let ok = false;
  let statusCode = 0;
  let errorMsg = '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(monitor.targetUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: { 'User-Agent': 'VibeShield-UptimeMonitor/1.0' },
    });
    statusCode = res.status;
    ok = statusCode >= 200 && statusCode < 400;
    if (!ok) {
      const bodySnippet = await res.text().catch(() => '');
      errorMsg = `HTTP ${statusCode}${bodySnippet ? `: ${redactEvidence(bodySnippet).slice(0, 140)}` : ''}`;
    }
  } catch (err) {
    errorMsg = err?.name === 'AbortError' ? 'Timeout after 8000ms' : String(err?.message || 'Fetch error').slice(0, 200);
  } finally {
    clearTimeout(timer);
  }

  const latencyMs = Date.now() - t0;
  const sample = { checkedAt: new Date(), ok, statusCode, latencyMs, error: errorMsg };

  monitor.recentChecks = [sample, ...(monitor.recentChecks || [])].slice(0, 20);
  monitor.lastCheckedAt = sample.checkedAt;
  monitor.lastStatusCode = statusCode;
  monitor.lastLatencyMs = latencyMs;
  monitor.lastError = errorMsg;

  if (ok) {
    monitor.consecutiveFailures = 0;
    monitor.status = latencyMs > 3000 ? 'degraded' : 'healthy';
    // Auto-resolve any open incident linked to this monitor
    await Incident.updateMany(
      { monitorId: monitor._id, status: { $in: ['open', 'acknowledged'] } },
      { $set: { status: 'resolved', resolvedAt: new Date(), resolvedBy: 'monitor-auto-recovery' } }
    );
  } else {
    monitor.consecutiveFailures = (monitor.consecutiveFailures || 0) + 1;
    monitor.status = 'down';
    const existingOpen = await Incident.findOne({ monitorId: monitor._id, status: { $in: ['open', 'acknowledged'] } });
    if (!existingOpen) {
      await Incident.create({
        monitorId: monitor._id,
        monitorName: monitor.name,
        targetUrl: monitor.targetUrl,
        status: 'open',
        severity: statusCode >= 500 || statusCode === 0 ? 'critical' : 'high',
        summary: `${monitor.name} failed health check (${errorMsg || `HTTP ${statusCode}`})`,
        errorSnippet: errorMsg,
        statusCode,
      });
    }
  }

  await monitor.save();
  return sample;
}

const TRIAGE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    rootCause: { type: Type.STRING },
    impact: { type: Type.STRING },
    remediationSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['rootCause', 'impact', 'remediationSteps'],
};

export async function triageIncidentWithGemini(incident) {
  if (!env.geminiApiKey) {
    return {
      status: 'unavailable',
      rootCause: 'GEMINI_API_KEY is not configured on the backend.',
      impact: 'Manual operator investigation required.',
      remediationSteps: ['Inspect service logs and verify target reachability.'],
      model: '',
      generatedAt: new Date(),
    };
  }

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const resp = await ai.models.generateContent({
    model: env.geminiModel,
    contents: [
      'Provide a concise incident root-cause hypothesis and remediation checklist (JSON) for this sanitized health-check failure:',
      JSON.stringify({
        monitorName: incident.monitorName,
        targetUrl: incident.targetUrl,
        statusCode: incident.statusCode,
        errorSnippet: redactEvidence(incident.errorSnippet || ''),
      }),
    ].join('\n\n'),
    config: {
      responseMimeType: 'application/json',
      responseJsonSchema: TRIAGE_SCHEMA,
      temperature: 0.2,
    },
  });

  const parsed = JSON.parse(resp.text || '{}');
  return {
    status: 'completed',
    rootCause: String(parsed.rootCause || 'Unknown failure cause').slice(0, 600),
    impact: String(parsed.impact || 'Potential service unavailability').slice(0, 400),
    remediationSteps: Array.isArray(parsed.remediationSteps)
      ? parsed.remediationSteps.map((s) => String(s).slice(0, 260)).slice(0, 5)
      : ['Check upstream server health and recent deploys.'],
    model: env.geminiModel,
    generatedAt: new Date(),
  };
}

let pollTimer = null;
export function startMonitorPoller() {
  if (pollTimer || env.nodeEnv === 'test') return;
  const interval = Math.max(30_000, Number(env.monitorPollMs || 60_000));
  pollTimer = setInterval(async () => {
    if (!isDatabaseConnected()) return;
    try {
      const enabled = await AppMonitor.find({ enabled: true }).limit(20);
      for (const m of enabled) {
        await runMonitorCheck(m).catch(() => {});
      }
    } catch (err) {
      logger.warn('Monitor poller tick failed', { message: err?.message });
    }
  }, interval);
  if (pollTimer.unref) pollTimer.unref();
}
