import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calculateSecurityScore, normalizeSeverity } from '../src/utils/scoring.js';

describe('calculateSecurityScore', () => {
  it('returns 100 and honest label when there are zero findings', () => {
    const res = calculateSecurityScore([]);
    assert.equal(res.score, 100);
    assert.equal(res.penalty, 0);
    assert.equal(res.scoreLabel, 'No Rule Matches');
    assert.deepEqual(res.severityCounts, {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      total: 0,
    });
  });

  it('subtracts exact documented penalties per severity', () => {
    const findings = [
      { severity: 'critical' }, // -25
      { severity: 'high' },     // -15
      { severity: 'medium' },   // -8
      { severity: 'low' },      // -3
    ];
    const res = calculateSecurityScore(findings);
    assert.equal(res.penalty, 51);
    assert.equal(res.score, 49);
    assert.equal(res.scoreLabel, 'Elevated Risk');
    assert.equal(res.severityCounts.total, 4);
  });

  it('clamps score at 0 when penalties exceed 100', () => {
    const res = calculateSecurityScore({ critical: 5, high: 2, medium: 0, low: 0 });
    assert.equal(res.penalty, 155);
    assert.equal(res.score, 0);
    assert.equal(res.scoreLabel, 'High Risk');
  });

  it('normalizes Semgrep severity strings safely', () => {
    assert.equal(normalizeSeverity('CRITICAL'), 'critical');
    assert.equal(normalizeSeverity('ERROR'), 'high');
    assert.equal(normalizeSeverity('WARNING'), 'medium');
    assert.equal(normalizeSeverity('INFO'), 'low');
    assert.equal(normalizeSeverity('unknown'), 'medium');
  });
});
