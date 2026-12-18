export const SAMPLE_VENDOR_PORTAL_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Vendor Portal (Sample Hosted App)</title>
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Inter', sans-serif; background: #070b09; color: #eef2ee; padding: 28px; }
    .card { max-width: 720px; margin: 0 auto; background: #0d1310; border: 1px solid rgba(34,197,126,.3); border-radius: 14px; padding: 24px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; background: rgba(34,197,126,.14); color: #6ee7b7; font-size: 11px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 13px; }
    th, td { padding: 10px; border-bottom: 1px solid rgba(255,255,255,.07); text-align: left; }
    th { color: #8c968e; font-size: 11px; text-transform: uppercase; }
    .meta { margin-top: 14px; font-family: monospace; font-size: 12px; color: #8c968e; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">PROTECTED BY VIBESHIELD AUTH GATE</span>
    <h1 style="margin: 12px 0 6px; font-size: 22px;">Vendor Onboarding Portal (Sample)</h1>
    <p style="color:#8c968e; margin:0; font-size:14px;">This static internal app is served strictly inside VibeShield’s authenticated, RBAC-gated sandbox.</p>
    <div id="ctx" class="meta">Loading session identity...</div>
    <table>
      <thead><tr><th>Vendor</th><th>Status</th><th>Owner</th></tr></thead>
      <tbody>
        <tr><td>Halden Fasteners</td><td style="color:#6ee7b7">Approved</td><td>ops@company.example</td></tr>
        <tr><td>Northwind Pumps</td><td style="color:#fbbf24">Pending Review</td><td>finance@company.example</td></tr>
      </tbody>
    </table>
  </div>
  <script>
    const c = window.__VIBESHIELD_CTX__ || {};
    document.getElementById('ctx').textContent =
      'Session: ' + (c.userEmail || 'unknown') + ' (' + (c.userRole || 'member') + ') · Env: ' + (c.environment || 'staging') + ' · Secrets injected: ' + (c.secretKeyCount || 0) + ' key name(s) only';
  </script>
</body>
</html>`;

export function injectSafeRuntimeContext(html, ctx) {
  const safeJson = JSON.stringify({
    appName: String(ctx.appName || ''),
    userEmail: String(ctx.userEmail || ''),
    userRole: String(ctx.userRole || ''),
    environment: String(ctx.environment || ''),
    secretKeyCount: Number(ctx.secretKeyCount || 0),
    secretNames: Array.isArray(ctx.secretNames) ? ctx.secretNames.slice(0, 20) : [],
  }).replace(/</g, '\\u003c');

  const snippet = `<script>window.__VIBESHIELD_CTX__=${safeJson};</script>`;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, `<head$1>${snippet}`);
  }
  return `${snippet}${html}`;
}
