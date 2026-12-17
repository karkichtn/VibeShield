import { isDatabaseConnected } from '../config/db.js';
import { GovernedApp } from '../models/GovernedApp.js';
import { PolicyConfig } from '../models/PolicyConfig.js';
import { logger } from '../utils/logger.js';

export async function getOrCreatePolicy() {
  if (!isDatabaseConnected()) {
    return {
      key: 'default',
      blockOnCritical: true,
      blockOnHighCves: true,
      minScoreThreshold: 65,
      requireReviewerApproval: true,
      defaultAppVisibility: 'private',
      allowedAiModels: ['gemini-3.5-flash-lite'],
      monthlyAiBudgetCents: 500,
      perAppAiBudgetCents: 100,
      autoArchiveDays: 90,
      deploymentTargetLabel: 'Own Cloud (AWS / GCP / Azure — IAM role pending)',
      ssoModeLabel: 'Workspace session auth active (SAML/OIDC IdP ready)',
    };
  }

  let policy = await PolicyConfig.findOne({ key: 'default' });
  if (!policy) {
    policy = await PolicyConfig.create({ key: 'default' });
  }
  return policy;
}

export function evaluatePolicy({ score = 100, severityCounts = {}, dependencySummary = {} }, policy = {}) {
  const violations = [];
  let blocked = false;

  const critical = Number(severityCounts.critical || 0);
  const criticalCves = Number(dependencySummary.criticalCount || 0);
  const highCves = Number(dependencySummary.highCount || 0);
  const minScore = Number(policy.minScoreThreshold ?? 65);

  if (policy.blockOnCritical && critical > 0) {
    blocked = true;
    violations.push(`${critical} critical static-analysis finding(s) violate blockOnCritical policy.`);
  }

  if (policy.blockOnHighCves && (criticalCves > 0 || highCves > 0)) {
    blocked = true;
    violations.push(
      `${criticalCves + highCves} critical/high dependency CVE(s) violate blockOnHighCves policy.`
    );
  }

  if (score < minScore) {
    blocked = true;
    violations.push(`Security score ${score}/100 is below minimum threshold ${minScore}/100.`);
  }

  let status = 'pass';
  if (blocked) status = 'blocked';
  else if (policy.requireReviewerApproval) status = 'needs_review';

  return {
    status,
    violations,
    checkedAt: new Date(),
  };
}

export async function syncScanToGovernedApp(scanDoc, scanTokenHash, policy, ownerEmail = 'unassigned') {
  if (!isDatabaseConnected()) return null;
  try {
    const evaluation = scanDoc.policyEvaluation || { status: 'needs_review', violations: [] };
    const status =
      evaluation.status === 'blocked'
        ? 'blocked'
        : evaluation.status === 'pass'
          ? 'approved'
          : 'pending_review';

    const existing = await GovernedApp.findOne({ repositoryUrl: scanDoc.repositoryUrl });
    const appData = {
      repositoryName: scanDoc.repositoryName,
      repositoryUrl: scanDoc.repositoryUrl,
      defaultBranch: scanDoc.defaultBranch,
      latestScanHash: scanTokenHash,
      latestScore: scanDoc.score,
      severityCounts: scanDoc.severityCounts,
      dependencySummary: scanDoc.dependencies,
      policyGateStatus: evaluation.status,
      policyViolations: evaluation.violations,
      lastActivityAt: new Date(),
    };

    if (existing) {
      Object.assign(existing, appData);
      // Only automatically pull back to blocked if a regression occurs; keep manual approvals intact otherwise
      if (evaluation.status === 'blocked') existing.status = 'blocked';
      await existing.save();
      return existing;
    }

    const shortName = String(scanDoc.repositoryName || 'app').split('/').pop() || scanDoc.repositoryName;
    return await GovernedApp.create({
      name: shortName,
      ...appData,
      ownerEmail,
      source: 'scan',
      visibility: policy?.defaultAppVisibility || 'private',
      environment: 'staging',
      deploymentTarget: policy?.deploymentTargetLabel || 'Own Cloud (AWS/GCP — IAM pending)',
      status,
      allowedAiModels: policy?.allowedAiModels || ['gemini-3.5-flash-lite'],
      monthlyAiBudgetCents: policy?.perAppAiBudgetCents ?? 100,
    });
  } catch (err) {
    logger.warn('Failed to sync scan into GovernedApp registry', { message: err?.message });
    return null;
  }
}
