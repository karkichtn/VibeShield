export const SEVERITY_PENALTIES = {
  critical: 25,
  high: 15,
  medium: 8,
  low: 3,
};

export const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low'];

export const SCORE_DISCLAIMER =
  'This estimated score is derived deterministically from static-analysis rule matches (starting at 100 and subtracting 25 per Critical, 15 per High, 8 per Medium, and 3 per Low finding). Static analysis may produce false positives or miss runtime, architectural, and business-logic vulnerabilities. A high score or zero findings does not mean a repository is completely secure or penetration-tested.';

export function normalizeSeverity(raw) {
  const value = String(raw || '').toLowerCase();
  if (value === 'critical') return 'critical';
  if (value === 'high' || value === 'error') return 'high';
  if (value === 'medium' || value === 'warning') return 'medium';
  if (value === 'low' || value === 'info') return 'low';
  return 'medium';
}

export function countSeverities(findings = []) {
  const counts = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    total: 0,
  };

  for (const finding of findings) {
    const sev = normalizeSeverity(finding?.severity);
    counts[sev] += 1;
    counts.total += 1;
  }

  return counts;
}

export function getScoreLabel(score, totalFindings) {
  if (totalFindings === 0) return 'No Rule Matches';
  if (score >= 90) return 'Low Risk Signal';
  if (score >= 70) return 'Moderate Risk';
  if (score >= 40) return 'Elevated Risk';
  return 'High Risk';
}

export function calculateSecurityScore(findingsOrCounts = []) {
  const counts = Array.isArray(findingsOrCounts)
    ? countSeverities(findingsOrCounts)
    : {
        critical: Math.max(0, Number(findingsOrCounts.critical) || 0),
        high: Math.max(0, Number(findingsOrCounts.high) || 0),
        medium: Math.max(0, Number(findingsOrCounts.medium) || 0),
        low: Math.max(0, Number(findingsOrCounts.low) || 0),
      };

  const totalFindings = counts.critical + counts.high + counts.medium + counts.low;
  const penalty =
    counts.critical * SEVERITY_PENALTIES.critical +
    counts.high * SEVERITY_PENALTIES.high +
    counts.medium * SEVERITY_PENALTIES.medium +
    counts.low * SEVERITY_PENALTIES.low;

  const rawScore = 100 - penalty;
  const score = Math.max(0, Math.min(100, rawScore));

  return {
    score,
    penalty,
    scoreLabel: getScoreLabel(score, totalFindings),
    severityCounts: {
      critical: counts.critical,
      high: counts.high,
      medium: counts.medium,
      low: counts.low,
      total: totalFindings,
    },
  };
}
