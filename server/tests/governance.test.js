import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { parseDependencyManifests, scanDependencyManifests } from '../src/services/dependencyService.js';
import { evaluatePolicy } from '../src/services/policyService.js';
import { analyzeShadowAiLogs, SAMPLE_SHADOW_LOG } from '../src/services/shadowAiService.js';
import {
  decryptSecretValue,
  encryptSecretValue,
  hashPassword,
  maskSecretPreview,
  verifyPassword,
} from '../src/utils/cryptoBox.js';

describe('cryptoBox', () => {
  it('hashes and verifies passwords with random salt and scrypt', async () => {
    const h1 = await hashPassword('CorrectHorseBattery99');
    const h2 = await hashPassword('CorrectHorseBattery99');
    assert.notEqual(h1, h2);
    assert.equal(await verifyPassword('CorrectHorseBattery99', h1), true);
    assert.equal(await verifyPassword('wrong-password', h1), false);
  });

  it('encrypts and decrypts secrets using AES-256-GCM and masks previews', () => {
    const raw = 'sk-example-test-value-9876';
    const enc = encryptSecretValue(raw);
    assert.ok(enc.encryptedValue && enc.iv && enc.authTag);
    assert.ok(!enc.encryptedValue.includes(raw));
    assert.equal(decryptSecretValue(enc), raw);
    assert.equal(maskSecretPreview(raw), '••••9876');
    assert.equal(maskSecretPreview('short'), '••••••');
  });
});

describe('dependencyService', () => {
  it('parses package.json, package-lock.json, and requirements.txt cleanly', () => {
    const pkgs = parseDependencyManifests({
      'package.json': JSON.stringify({ dependencies: { lodash: '^4.17.15', local: 'file:../x' } }),
      'requirements.txt': 'requests==2.31.0 # comment\n# skip\nflask>=2.0',
    });
    assert.ok(pkgs.some((p) => p.ecosystem === 'npm' && p.name === 'lodash' && p.version === '4.17.15'));
    assert.ok(pkgs.some((p) => p.ecosystem === 'PyPI' && p.name === 'requests' && p.version === '2.31.0'));
    assert.ok(!pkgs.some((p) => p.name === 'local'));
  });

  it('returns completed CVE summary and upgrade command when OSV responds', async () => {
    const mockFetch = async (url) => {
      if (String(url).includes('querybatch')) {
        return { ok: true, json: async () => ({ results: [{ vulns: [{ id: 'GHSA-1234' }] }] }) };
      }
      return {
        ok: true,
        json: async () => ({
          id: 'GHSA-1234',
          summary: 'Prototype pollution critical issue',
          database_specific: { severity: 'HIGH' },
          affected: [{ package: { name: 'lodash' }, ranges: [{ events: [{ fixed: '4.17.21' }] }] }],
        }),
      };
    };

    const res = await scanDependencyManifests(
      { 'package.json': JSON.stringify({ dependencies: { lodash: '4.17.15' } }) },
      mockFetch
    );
    assert.equal(res.status, 'completed');
    assert.equal(res.vulnerableCount, 1);
    assert.equal(res.highCount, 1);
    assert.equal(res.vulnerabilities[0].upgradeCommand, 'npm install lodash@4.17.21');
  });

  it('handles offline OSV gracefully without fabricating clean results', async () => {
    const mockFetch = async () => {
      throw new Error('network down');
    };
    const res = await scanDependencyManifests(
      { 'package.json': JSON.stringify({ dependencies: { express: '4.18.2' } }) },
      mockFetch
    );
    assert.equal(res.status, 'unavailable');
  });
});

describe('policyService', () => {
  it('blocks releases violating critical findings, high CVEs, or min score threshold', () => {
    const res = evaluatePolicy(
      { score: 50, severityCounts: { critical: 1 }, dependencySummary: { highCount: 2 } },
      { blockOnCritical: true, blockOnHighCves: true, minScoreThreshold: 65, requireReviewerApproval: true }
    );
    assert.equal(res.status, 'blocked');
    assert.equal(res.violations.length, 3);
  });

  it('requires review when clean but requireReviewerApproval is true, else passes', () => {
    const needsReview = evaluatePolicy(
      { score: 95, severityCounts: { critical: 0 }, dependencySummary: { highCount: 0 } },
      { blockOnCritical: true, blockOnHighCves: true, minScoreThreshold: 65, requireReviewerApproval: true }
    );
    assert.equal(needsReview.status, 'needs_review');

    const pass = evaluatePolicy(
      { score: 95, severityCounts: { critical: 0 }, dependencySummary: { highCount: 0 } },
      { blockOnCritical: true, blockOnHighCves: true, minScoreThreshold: 65, requireReviewerApproval: false }
    );
    assert.equal(pass.status, 'pass');
  });
});

describe('shadowAiService', () => {
  it('detects Shadow AI apps, tunnels, and external DBs from CSV proxy logs', () => {
    const res = analyzeShadowAiLogs(SAMPLE_SHADOW_LOG);
    assert.equal(res.sourceFormat, 'csv');
    assert.ok(res.summary.totalApps >= 7);
    assert.ok(res.summary.criticalCount >= 2); // ngrok + supabase
    assert.ok(res.discoveredApps.some((a) => a.platform === 'ngrok Tunnel' && a.publicExposure === true));
    assert.ok(res.discoveredApps.some((a) => a.platform === 'Supabase' && a.riskLevel === 'critical'));
  });
});

describe('Control Plane RBAC guards', () => {
  it('rejects unauthenticated access to protected governance endpoints with 401/503', async () => {
    const app = createApp();
    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    try {
      for (const path of ['/api/apps', '/api/vault', '/api/ai-gateway', '/api/datasources', '/api/auth/me']) {
        const res = await fetch(`http://127.0.0.1:${port}${path}`);
        assert.ok(res.status === 401 || res.status === 503, `Expected 401/503 on ${path}, got ${res.status}`);
      }
      const sample = await fetch(`http://127.0.0.1:${port}/api/shadow/sample`);
      assert.equal(sample.status, 200);
      const body = await sample.json();
      assert.equal(body.isSample, true);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
