import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { AiUsageLog } from '../models/AiUsageLog.js';
import { AppApiKey } from '../models/AppApiKey.js';
import { GovernedApp } from '../models/GovernedApp.js';
import { VaultSecret } from '../models/VaultSecret.js';
import { AppError } from '../utils/AppError.js';
import { decryptSecretValue, hashToken } from '../utils/cryptoBox.js';
import { logAuditEvent } from './auditService.js';
import { getOrCreatePolicy } from './policyService.js';

function startOfMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function estimateCostCents(promptTokens, completionTokens) {
  const usd = (promptTokens / 1_000_000) * 0.1 + (completionTokens / 1_000_000) * 0.4;
  return Math.max(0.01, Math.round(usd * 100 * 100) / 100);
}

export async function authenticateAppApiKey(rawKey) {
  if (!rawKey || !rawKey.startsWith('vs_app_')) {
    throw new AppError(401, 'INVALID_APP_KEY', 'Provide a valid VibeShield app key (Authorization: Bearer vs_app_...).');
  }
  const keyDoc = await AppApiKey.findOne({ keyHash: hashToken(rawKey), status: 'active' });
  if (!keyDoc) {
    throw new AppError(401, 'APP_KEY_REVOKED', 'App API key is invalid or revoked.');
  }
  const app = await GovernedApp.findById(keyDoc.appId);
  if (!app) throw new AppError(404, 'APP_NOT_FOUND', 'Linked governed app no longer exists.');
  if (app.status === 'blocked' || app.status === 'archived') {
    throw new AppError(403, 'APP_NOT_ACTIVE', `App "${app.name}" is ${app.status} and cannot call the AI Gateway.`);
  }
  return { keyDoc, app };
}

export async function proxyLlmRequest({ keyDoc, app, model, prompt, systemInstruction = '', actorEmail = 'app-key' }) {
  const targetModel = String(model || env.geminiModel).trim();
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt || cleanPrompt.length > 8000) {
    throw new AppError(400, 'INVALID_PROMPT', 'Prompt is required (max 8000 characters).');
  }

  const policy = await getOrCreatePolicy();
  const wsAllowed = Array.isArray(policy.allowedAiModels) ? policy.allowedAiModels : [env.geminiModel];
  const appAllowed = Array.isArray(keyDoc.allowedModels) && keyDoc.allowedModels.length > 0
    ? keyDoc.allowedModels
    : wsAllowed;

  if (!wsAllowed.includes(targetModel) || !appAllowed.includes(targetModel)) {
    await AiUsageLog.create({
      actorEmail,
      appId: String(app._id),
      appName: app.name,
      model: targetModel,
      status: 'blocked_model',
      reason: `Model ${targetModel} denied by gateway allowlist.`,
    });
    await logAuditEvent({
      action: 'ai.proxy_blocked_model',
      targetType: 'app',
      targetName: app.name,
      summary: `AI Proxy blocked disallowed model "${targetModel}" for ${app.name}`,
    });
    throw new AppError(403, 'AI_MODEL_BLOCKED', `Model "${targetModel}" is blocked by workspace/app allowlist.`);
  }

  // Monthly budget check (workspace + app)
  const monthStart = startOfMonth();
  const wsAgg = await AiUsageLog.aggregate([
    { $match: { status: 'allowed', createdAt: { $gte: monthStart } } },
    { $group: { _id: null, totalCents: { $sum: '$estimatedCostCents' } } },
  ]);
  const wsSpend = Number(wsAgg[0]?.totalCents || 0);
  if (policy.monthlyAiBudgetCents > 0 && wsSpend >= policy.monthlyAiBudgetCents) {
    await AiUsageLog.create({
      actorEmail,
      appId: String(app._id),
      appName: app.name,
      model: targetModel,
      status: 'blocked_budget',
      reason: 'Workspace monthly budget cap reached.',
    });
    throw new AppError(429, 'AI_BUDGET_EXCEEDED', 'Workspace monthly AI budget cap has been reached.');
  }
  if (app.monthlyAiBudgetCents > 0 && app.monthlyAiSpendCents >= app.monthlyAiBudgetCents) {
    await AiUsageLog.create({
      actorEmail,
      appId: String(app._id),
      appName: app.name,
      model: targetModel,
      status: 'blocked_budget',
      reason: `App budget cap reached for ${app.name}.`,
    });
    throw new AppError(429, 'APP_AI_BUDGET_EXCEEDED', `Monthly AI budget for "${app.name}" has been reached.`);
  }

  // Runtime Vault Secret Injection (app never sees raw upstream key!)
  let injectedKey = '';
  let keySource = 'server_env';
  if (keyDoc.vaultKeyName) {
    const secretDoc = await VaultSecret.findOne({ keyName: keyDoc.vaultKeyName, status: 'active' });
    if (secretDoc) {
      injectedKey = decryptSecretValue(secretDoc);
      keySource = `vault:${secretDoc.keyName}`;
    }
  }
  if (!injectedKey) injectedKey = env.geminiApiKey;
  if (!injectedKey) {
    throw new AppError(503, 'AI_KEY_UNAVAILABLE', 'No Gemini API key configured in Vault or server/.env.');
  }

  const t0 = Date.now();
  try {
    const ai = new GoogleGenAI({ apiKey: injectedKey });
    const resp = await ai.models.generateContent({
      model: targetModel,
      contents: cleanPrompt,
      config: systemInstruction ? { systemInstruction: String(systemInstruction).slice(0, 1000), temperature: 0.2 } : { temperature: 0.2 },
    });

    const outputText = String(resp?.text || '');
    const latencyMs = Date.now() - t0;
    const promptTokens = Number(resp?.usageMetadata?.promptTokenCount || Math.max(10, Math.round(cleanPrompt.length / 4)));
    const completionTokens = Number(resp?.usageMetadata?.candidatesTokenCount || Math.max(10, Math.round(outputText.length / 4)));
    const totalTokens = promptTokens + completionTokens;
    const costCents = estimateCostCents(promptTokens, completionTokens);

    keyDoc.lastUsedAt = new Date();
    await keyDoc.save();
    app.monthlyAiSpendCents = Math.round((app.monthlyAiSpendCents + costCents) * 100) / 100;
    app.lastActivityAt = new Date();
    await app.save();

    await AiUsageLog.create({
      actorEmail,
      appId: String(app._id),
      appName: app.name,
      model: targetModel,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostCents: costCents,
      latencyMs,
      status: 'allowed',
      reason: `Proxy call via ${keyDoc.keyPrefix} (key=${keySource})`,
    });

    await logAuditEvent({
      action: 'ai.proxy_allowed',
      targetType: 'app',
      targetName: app.name,
      summary: `AI Proxy routed ${targetModel} for ${app.name} (${totalTokens} tok, ${latencyMs}ms, source=${keySource})`,
    });

    return {
      model: targetModel,
      text: outputText,
      usage: { promptTokens, completionTokens, totalTokens, estimatedCostCents: costCents },
      latencyMs,
      injectedKeySource: keySource,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    await AiUsageLog.create({
      actorEmail,
      appId: String(app._id),
      appName: app.name,
      model: targetModel,
      latencyMs: Date.now() - t0,
      status: 'error',
      reason: String(err?.message || 'UPSTREAM_ERROR').slice(0, 220),
    });
    throw new AppError(502, 'AI_UPSTREAM_FAILED', `Upstream LLM call failed: ${String(err?.message || 'error').slice(0, 140)}`);
  }
}
