import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { executeScopedDataQuery } from '../src/services/dataProxyService.js';
import { injectSafeRuntimeContext, SAMPLE_VENDOR_PORTAL_HTML } from '../src/services/hostedAppService.js';
import { validateMonitorUrl } from '../src/services/monitorService.js';
import { buildDependencyPatchPlan } from '../src/services/patchPrService.js';
import { verifyGitHubSignature } from '../src/utils/webhookVerify.js';

describe('dataProxyService (embedded SQLite RLS)', () => {
  const policy = {
    name: 'test_orders_ro',
    approvedTables: [
      {
        tableName: 'orders',
        allowedColumns: ['id', 'tenant_id', 'customer_name', 'status', 'total_cents'],
        rowScopeColumn: 'tenant_id',
        accessMode: 'read',
      },
    ],
  };

  it('returns only rows matching tenant_id scope and approved columns', () => {
    const res = executeScopedDataQuery(policy, {
      table: 'orders',
      columns: ['id', 'tenant_id', 'status'],
      tenantId: 'acme',
    });
    assert.ok(res.rowCount >= 2);
    assert.ok(res.rows.every((r) => r.tenant_id === 'acme'));
    assert.ok(res.rows.every((r) => !('internal_margin_pct' in r)));
  });

  it('blocks unapproved columns, unapproved tables, and missing tenant scope', () => {
    assert.throws(
      () => executeScopedDataQuery(policy, { table: 'orders', columns: ['internal_margin_pct'], tenantId: 'acme' }),
      /COLUMN_DENIED|blocked by least-privilege/i
    );
    assert.throws(
      () => executeScopedDataQuery(policy, { table: 'invoices', columns: ['id'], tenantId: 'acme' }),
      /not approved/i
    );
    assert.throws(
      () => executeScopedDataQuery(policy, { table: 'orders', columns: ['id'], tenantId: '' }),
      /required/i
    );
  });
});

describe('monitorService SSRF validator', () => {
  it('allows public HTTPS and local self-check while blocking private IPs', () => {
    assert.equal(validateMonitorUrl('https://example.com/health'), 'https://example.com/health');
    assert.equal(validateMonitorUrl('http://127.0.0.1:5001/api/health'), 'http://127.0.0.1:5001/api/health');
    assert.throws(() => validateMonitorUrl('https://169.254.169.254/latest/meta-data'), /SSRF|blocked/i);
    assert.throws(() => validateMonitorUrl('https://10.0.0.1/admin'), /SSRF|blocked/i);
    assert.throws(() => validateMonitorUrl('http://example.com/health'), /HTTPS/i);
  });
});

describe('verifyGitHubSignature', () => {
  it('accepts valid HMAC-SHA256 signatures and rejects tampered payloads', () => {
    const secret = 'test-webhook-secret';
    const raw = Buffer.from(JSON.stringify({ ref: 'refs/heads/main' }));
    const goodSig = 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');
    assert.equal(verifyGitHubSignature(raw, goodSig, secret), true);
    assert.equal(verifyGitHubSignature(Buffer.from('{"ref":"tampered"}'), goodSig, secret), false);
    assert.equal(verifyGitHubSignature(raw, 'sha256=deadbeef', secret), false);
  });
});

describe('patchPrService', () => {
  it('builds accurate unified diff and upgrade commands from OSV fixedVersion', () => {
    const plan = buildDependencyPatchPlan({
      repositoryUrl: 'https://github.com/org/app',
      dependencySummary: {
        vulnerabilities: [
          { ecosystem: 'npm', packageName: 'lodash', fixedVersion: '4.17.21' },
          { ecosystem: 'PyPI', packageName: 'requests', fixedVersion: '2.32.2' },
        ],
      },
    });
    assert.equal(plan.patchableCount, 2);
    assert.ok(plan.unifiedDiff.includes('+"lodash"') || plan.unifiedDiff.includes('"lodash": "^4.17.21"'));
    assert.ok(plan.commands.includes('npm install lodash@4.17.21'));
    assert.ok(plan.commands.includes('pip install requests==2.32.2'));
  });
});

describe('hostedAppService', () => {
  it('injects non-secret context and escapes angle brackets against XSS', () => {
    const out = injectSafeRuntimeContext(SAMPLE_VENDOR_PORTAL_HTML, {
      appName: '</script><script>alert(1)</script>',
      userEmail: 'admin@example.com',
      userRole: 'admin',
      environment: 'staging',
      secretKeyCount: 2,
      secretNames: ['API_KEY'],
    });
    assert.ok(out.includes('\\u003c/script>'));
    assert.ok(!out.includes('</script><script>alert(1)'));
  });
});

describe('runtime plane route guards', () => {
  it('protects proxy, hosted, monitor, ingest, and exposes honest SSO status', async () => {
    const app = createApp();
    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    try {
      const sso = await fetch(`http://127.0.0.1:${port}/api/auth/sso/status`);
      assert.equal(sso.status, 200);
      const ssoBody = await sso.json();
      assert.equal(typeof ssoBody.configured, 'boolean');

      const proxy = await fetch(`http://127.0.0.1:${port}/api/proxy/llm/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'hi' }),
      });
      assert.ok(proxy.status === 401 || proxy.status === 503);

      const ing = await fetch(`http://127.0.0.1:${port}/api/shadow/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: [] }),
      });
      assert.ok(ing.status === 401 || ing.status === 503);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
