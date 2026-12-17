import { isDatabaseConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { AiUsageLog } from '../models/AiUsageLog.js';
import { GovernedApp } from '../models/GovernedApp.js';
import { AppError } from '../utils/AppError.js';
import { logAuditEvent } from './auditService.js';
import { analyzeFindingsWithGemini } from './geminiService.js';
import { getOrCreatePolicy } from './policyService.js';

function startOfMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

// Conservative cost estimator (cents) for Gemini Flash-Lite style pricing (~$0.10/1M in, $0.40/1M out)
function estimateCostCents(promptTokens, completionTokens) {
  const usd = (promptTokens / 1_000_000) * 0.1 + (completionTokens / 1_000_000) * 0.4;
  return Math.max(0.01, Math.round(usd * 100 * 100) / 100);
}

export async function runGovernedAiAnalysis({ scanDoc, scanHash = null, user = null }) {
  const model = env.geminiModel;
  const policy = await getOrCreatePolicy();
  const allowedModels = Array.isArray(policy.allowedAiModels) ? policy.allowedAiModels : [model];

  // 1. Model Allowlist Check
  if (!allowedModels.includes(model)) {
    if (isDatabaseConnected()) {
      await AiUsageLog.create({
        actorEmail: user?.email || 'anonymous',
        scanHash,
        appName: scanDoc.repositoryName,
        model,
        status: 'blocked_model',
        reason: `Model ${model} is not in workspace allowlist (${allowedModels.join(', ')}).`,
      });
    }
    await logAuditEvent({
      user,
      action: 'ai.blocked',
      targetType: 'scan',
      targetName: scanDoc.repositoryName,
      summary: `Blocked AI call using disallowed model ${model}`,
    });
    throw new AppError(
      403,
      'AI_MODEL_BLOCKED',
      `Model "${model}" is blocked by workspace AI governance policy. Allowed: ${allowedModels.join(', ') || 'none'}.`
    );
  }

  // 2. Monthly Budget Enforcement (workspace + app)
  let linkedApp = null;
  if (isDatabaseConnected()) {
    const monthStart = startOfMonth();
    const workspaceAgg = await AiUsageLog.aggregate([
      { $match: { status: 'allowed', createdAt: { $gte: monthStart } } },
      { $group: { _id: null, totalCents: { $sum: '$estimatedCostCents' } } },
    ]);
    const workspaceSpendCents = Number(workspaceAgg[0]?.totalCents || 0);

    if (policy.monthlyAiBudgetCents > 0 && workspaceSpendCents >= policy.monthlyAiBudgetCents) {
      await AiUsageLog.create({
        actorEmail: user?.email || 'anonymous',
        scanHash,
        appName: scanDoc.repositoryName,
        model,
        status: 'blocked_budget',
        reason: `Workspace monthly budget reached ($${(workspaceSpendCents / 100).toFixed(2)} / $${(policy.monthlyAiBudgetCents / 100).toFixed(2)}).`,
      });
      await logAuditEvent({
        user,
        action: 'ai.blocked',
        targetType: 'scan',
        targetName: scanDoc.repositoryName,
        summary: 'Blocked AI call — workspace monthly budget cap exceeded',
      });
      throw new AppError(
        429,
        'AI_BUDGET_EXCEEDED',
        `Workspace monthly AI budget ($${(policy.monthlyAiBudgetCents / 100).toFixed(2)}) has been reached. Raise the budget in Control Plane → AI Gateway.`
      );
    }

    linkedApp = await GovernedApp.findOne({ repositoryUrl: scanDoc.repositoryUrl });
    if (linkedApp && linkedApp.monthlyAiBudgetCents > 0) {
      if (linkedApp.monthlyAiSpendCents >= linkedApp.monthlyAiBudgetCents) {
        await AiUsageLog.create({
          actorEmail: user?.email || 'anonymous',
          scanHash,
          appId: String(linkedApp._id),
          appName: linkedApp.name,
          model,
          status: 'blocked_budget',
          reason: `Per-app monthly budget exceeded for ${linkedApp.name}.`,
        });
        throw new AppError(
          429,
          'APP_AI_BUDGET_EXCEEDED',
          `Monthly AI budget for ${linkedApp.name} ($${(linkedApp.monthlyAiBudgetCents / 100).toFixed(2)}) has been reached.`
        );
      }
    }
  }

  // 3. Execute underlying Gemini call through strict existing sanitization
  const t0 = Date.now();
  try {
    const aiAnalysis = await analyzeFindingsWithGemini(scanDoc);
    const latencyMs = Date.now() - t0;

    // Conservative token approximation based on sanitized input/output size (SDK metadata used when available)
    const promptTokens = Math.max(250, Math.round(JSON.stringify(scanDoc.findings || []).slice(0, 12000).length / 4));
    const completionTokens = Math.max(120, Math.round(JSON.stringify(aiAnalysis.findingAnalyses || []).length / 4));
    const totalTokens = promptTokens + completionTokens;
    const costCents = estimateCostCents(promptTokens, completionTokens);

    if (isDatabaseConnected()) {
      await AiUsageLog.create({
        actorEmail: user?.email || 'anonymous',
        scanHash,
        appId: linkedApp ? String(linkedApp._id) : null,
        appName: linkedApp?.name || scanDoc.repositoryName,
        model,
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCostCents: costCents,
        latencyMs,
        status: 'allowed',
        reason: `${aiAnalysis.findingAnalyses.length} finding(s) explained`,
      });
      if (linkedApp) {
        linkedApp.monthlyAiSpendCents = Math.round((linkedApp.monthlyAiSpendCents + costCents) * 100) / 100;
        await linkedApp.save();
      }
    }

    await logAuditEvent({
      user,
      action: 'ai.called',
      targetType: 'scan',
      targetName: scanDoc.repositoryName,
      summary: `AI Gateway allowed ${model} (${totalTokens} est. tokens, ${latencyMs}ms)`,
      metadata: { model, totalTokens, latencyMs },
    });

    return aiAnalysis;
  } catch (err) {
    if (isDatabaseConnected()) {
      await AiUsageLog.create({
        actorEmail: user?.email || 'anonymous',
        scanHash,
        appId: linkedApp ? String(linkedApp._id) : null,
        appName: linkedApp?.name || scanDoc.repositoryName,
        model,
        latencyMs: Date.now() - t0,
        status: 'error',
        reason: String(err?.code || err?.message || 'AI_ERROR').slice(0, 240),
      });
    }
    throw err;
  }
}

export async function getAiGatewaySummary() {
  const policy = await getOrCreatePolicy();
  const monthStart = startOfMonth();

  const [usageAgg, recentLogs] = await Promise.all([
    AiUsageLog.aggregate([
      { $match: { createdAt: { $gte: monthStart } } },
      {
        $group: {
          _id: '$status',
          calls: { $sum: 1 },
          tokens: { $sum: '$totalTokens' },
          cents: { $sum: '$estimatedCostCents' },
        },
      },
    ]),
    AiUsageLog.find().sort({ createdAt: -1 }).limit(40).lean(),
  ]);

  let allowedCalls = 0;
  let blockedCalls = 0;
  let totalTokens = 0;
  let monthlySpendCents = 0;

  for (const row of usageAgg) {
    if (row._id === 'allowed') {
      allowedCalls += row.calls;
      totalTokens += row.tokens;
      monthlySpendCents += row.cents;
    } else if (row._id === 'blocked_model' || row._id === 'blocked_budget') {
      blockedCalls += row.calls;
    }
  }

  return {
    activeModel: env.geminiModel,
    allowedModels: policy.allowedAiModels || [env.geminiModel],
    monthlyBudgetCents: policy.monthlyAiBudgetCents,
    perAppBudgetCents: policy.perAppAiBudgetCents,
    monthlySpendCents: Math.round(monthlySpendCents * 100) / 100,
    allowedCalls,
    blockedCalls,
    totalTokens,
    logs: recentLogs.map((l) => ({
      id: String(l._id),
      actorEmail: l.actorEmail,
      appName: l.appName,
      model: l.model,
      totalTokens: l.totalTokens,
      estimatedCostCents: l.estimatedCostCents,
      latencyMs: l.latencyMs,
      status: l.status,
      reason: l.reason,
      createdAt: l.createdAt,
    })),
  };
}
