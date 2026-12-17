import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('API validation and health endpoints', () => {
  it('GET /api/health returns service readiness shape without leaking secrets', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'vibeshield-api');
    assert.equal(typeof body.semgrep.available, 'boolean');
    assert.equal(typeof body.database.connected, 'boolean');
    assert.equal(typeof body.ai.configured, 'boolean');
    assert.equal('geminiApiKey' in body, false);
    assert.equal('mongodbUri' in body, false);
  });

  it('POST /api/scans rejects non-GitHub and local URLs with 400', async () => {
    const res = await fetch(`${baseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repoUrl: 'http://127.0.0.1:8080/secret' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'INVALID_REPO_URL');
  });

  it('GET /api/scans/:accessToken rejects malformed access tokens with 400', async () => {
    const res = await fetch(`${baseUrl}/api/scans/not-a-valid-token`);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'INVALID_ACCESS_TOKEN');
  });

  it('GET /api/scans/history does not treat "history" as an accessToken param', async () => {
    const res = await fetch(`${baseUrl}/api/scans/history`);
    // Either 200 { scans: [] } if DB connected, or 503 DATABASE_UNAVAILABLE — never 400 INVALID_ACCESS_TOKEN
    assert.notEqual(res.status, 400);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    const res = await fetch(`${baseUrl}/api/nonexistent-route`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error.code, 'NOT_FOUND');
  });
});
