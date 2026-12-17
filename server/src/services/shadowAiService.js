const SIGNATURES = [
  { match: /(?:^|\.)replit\.(?:dev|app|co)$/i, platform: 'Replit', category: 'AI App Builder', riskLevel: 'high', publicExposure: true, rec: 'Migrate app behind workspace review and verify no credentials are hardcoded.' },
  { match: /(?:^|\.)lovable\.app$/i, platform: 'Lovable', category: 'AI App Builder', riskLevel: 'high', publicExposure: true, rec: 'Inventory owner, scan exported GitHub repo with Semgrep, and move behind SSO.' },
  { match: /(?:^|\.)bolt\.new$/i, platform: 'Bolt.new', category: 'AI App Builder', riskLevel: 'high', publicExposure: true, rec: 'Export source to governed repo and enforce pre-release security gate.' },
  { match: /(?:^|\.)v0\.dev$/i, platform: 'Vercel v0', category: 'AI App Builder', riskLevel: 'medium', publicExposure: true, rec: 'Review generated UI code for XSS sinks before deploying internally.' },
  { match: /(?:^|\.)ngrok(?:-free)?\.app$/i, platform: 'ngrok Tunnel', category: 'Public Tunnel', riskLevel: 'critical', publicExposure: true, rec: 'Block unapproved tunnel exposure immediately and require cloud ingress.' },
  { match: /(?:^|\.)loca\.lt$/i, platform: 'LocalTunnel', category: 'Public Tunnel', riskLevel: 'critical', publicExposure: true, rec: 'Terminate public localhost tunnel and inspect exposed internal endpoints.' },
  { match: /(?:^|\.)streamlit\.app$/i, platform: 'Streamlit Cloud', category: 'External Hosting', riskLevel: 'high', publicExposure: true, rec: 'Confirm no sensitive CSV/DB dumps are exposed on a public Streamlit link.' },
  { match: /(?:^|\.)vercel\.app$/i, platform: 'Vercel Preview', category: 'External Hosting', riskLevel: 'high', publicExposure: true, rec: 'Audit deployment protection, secrets, and linked GitHub repository.' },
  { match: /(?:^|\.)netlify\.app$/i, platform: 'Netlify', category: 'External Hosting', riskLevel: 'high', publicExposure: true, rec: 'Verify site visibility and scan linked source repo.' },
  { match: /(?:^|\.)onrender\.com$/i, platform: 'Render', category: 'External Hosting', riskLevel: 'high', publicExposure: true, rec: 'Check environment secrets, TLS settings, and private networking.' },
  { match: /(?:^|\.)supabase\.co$/i, platform: 'Supabase', category: 'External Database', riskLevel: 'critical', publicExposure: true, rec: 'Enforce Row-Level Security (RLS) policies and move data source under Data Access Policy.' },
  { match: /(?:^|\.)firebaseapp\.com$/i, platform: 'Firebase', category: 'External Database', riskLevel: 'high', publicExposure: true, rec: 'Review Firestore security rules and public read/write exposure.' },
  { match: /(?:^|\.)claude\.ai$/i, platform: 'Claude', category: 'LLM Assistant', riskLevel: 'medium', publicExposure: false, rec: 'Route corporate prompts through approved AI gateway with budget limits.' },
  { match: /(?:^|\.)chatgpt\.com$/i, platform: 'ChatGPT', category: 'LLM Assistant', riskLevel: 'medium', publicExposure: false, rec: 'Verify workspace data-training opt-out and log AI usage.' },
  { match: /(?:^|\.)api\.openai\.com$/i, platform: 'OpenAI API', category: 'Direct LLM API', riskLevel: 'high', publicExposure: false, rec: 'Replace direct API keys with centralized AI gateway and per-app caps.' },
  { match: /(?:^|\.)api\.anthropic\.com$/i, platform: 'Anthropic API', category: 'Direct LLM API', riskLevel: 'high', publicExposure: false, rec: 'Vault API credentials and enforce model allowlist.' },
  { match: /(?:^|\.)huggingface\.co$/i, platform: 'Hugging Face', category: 'External AI / Models', riskLevel: 'medium', publicExposure: true, rec: 'Confirm downloaded models/Spaces comply with internal licensing and privacy rules.' },
  { match: /(?:^|\.)cursor\.sh$/i, platform: 'Cursor', category: 'AI Coding Tool', riskLevel: 'low', publicExposure: false, rec: 'Allow engineering use; require VibeShield scan on repos created with Cursor.' },
];

export const SAMPLE_SHADOW_LOG = [
  'user,timestamp,url',
  'priya.sharma@acme.example,2026-12-17T09:12:00Z,https://vendor-onboarding-beta.lovable.app/dashboard',
  'priya.sharma@acme.example,2026-12-17T09:18:00Z,https://xyz9941.supabase.co/rest/v1/vendors',
  'rohan.patel@acme.example,2026-12-17T10:02:00Z,https://finance-close-helper.replit.app/login',
  'rohan.patel@acme.example,2026-12-17T10:05:00Z,https://api.openai.com/v1/chat/completions',
  'ananya.iyer@acme.example,2026-12-17T11:20:00Z,https://acme-crm-sync.ngrok-free.app/webhook',
  'dev.nair@acme.example,2026-12-17T11:45:00Z,https://q4-forecast-tool.streamlit.app/',
  'dev.nair@acme.example,2026-12-17T12:10:00Z,https://claude.ai/chat/workspace-review',
  'meera.k@acme.example,2026-12-17T13:05:00Z,https://quote-builder-v2.vercel.app/',
  'meera.k@acme.example,2026-12-17T13:20:00Z,https://bolt.new/projects/invoice-matcher',
  'karthik.r@acme.example,2026-12-17T14:40:00Z,https://chatgpt.com/c/prompt-draft',
  'ananya.iyer@acme.example,2026-12-17T15:02:00Z,https://acme-crm-sync.ngrok-free.app/admin',
  'priya.sharma@acme.example,2026-12-17T16:15:00Z,https://vendor-onboarding-beta.lovable.app/export',
].join('\n');

function extractHostname(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return null;
  try {
    const candidate = /^https?:\/\//i.test(s) ? s : `https://${s}`;
    const u = new URL(candidate);
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    const host = u.hostname.toLowerCase();
    if (!host || !host.includes('.')) return null;
    return { host, safeUrl: `${u.protocol}//${host}${u.pathname}`.slice(0, 260) };
  } catch {
    return null;
  }
}

function matchSignature(host) {
  return SIGNATURES.find((sig) => sig.match.test(host)) || null;
}

export function analyzeShadowAiLogs(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      sourceFormat: 'lines',
      totalLinesParsed: 0,
      uniqueUsers: 0,
      summary: { totalApps: 0, criticalCount: 0, highCount: 0, mediumCount: 0, lowCount: 0, publicRiskCount: 0 },
      discoveredApps: [],
    };
  }

  let sourceFormat = 'lines';
  const records = [];

  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.logs) ? parsed.logs : [parsed];
      sourceFormat = 'json';
      for (const item of arr.slice(0, 2000)) {
        if (!item || typeof item !== 'object') continue;
        records.push({
          user: String(item.user || item.email || item.actor || 'unknown').slice(0, 120),
          url: String(item.url || item.domain || item.host || ''),
        });
      }
    } catch {
      sourceFormat = 'lines';
    }
  }

  if (records.length === 0) {
    const lines = text.split(/\r?\n/).slice(0, 2000);
    const first = lines[0]?.toLowerCase() || '';
    const isCsv = first.includes(',') && (first.includes('url') || first.includes('domain') || first.includes('host'));
    if (isCsv) {
      sourceFormat = 'csv';
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const urlIdx = headers.findIndex((h) => /url|domain|host|destination/.test(h));
      const userIdx = headers.findIndex((h) => /user|email|actor|src|owner/.test(h));
      for (const line of lines.slice(1)) {
        if (!line.trim()) continue;
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        records.push({
          user: (userIdx >= 0 && cols[userIdx] ? cols[userIdx] : 'unknown').slice(0, 120),
          url: urlIdx >= 0 ? cols[urlIdx] || '' : '',
        });
      }
    } else {
      for (const line of lines) {
        if (!line.trim()) continue;
        const urlMatch = line.match(/https?:\/\/[^\s,"']+/i);
        const emailMatch = line.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
        records.push({
          user: emailMatch ? emailMatch[0].toLowerCase() : 'unknown',
          url: urlMatch ? urlMatch[0] : line.trim().split(/\s+/)[0],
        });
      }
    }
  }

  const allUsers = new Set();
  const appBuckets = new Map();

  for (const rec of records) {
    const parsed = extractHostname(rec.url);
    if (!parsed) continue;
    const sig = matchSignature(parsed.host);
    if (!sig) continue;
    if (rec.user && rec.user !== 'unknown') allUsers.add(rec.user.toLowerCase());

    let bucket = appBuckets.get(parsed.host);
    if (!bucket) {
      bucket = {
        domain: parsed.host,
        platform: sig.platform,
        category: sig.category,
        riskLevel: sig.riskLevel,
        requestCount: 0,
        users: new Set(),
        publicExposure: sig.publicExposure,
        sampleUrl: parsed.safeUrl,
        recommendation: sig.rec,
        onboardedAppId: null,
      };
      appBuckets.set(parsed.host, bucket);
    }
    bucket.requestCount += 1;
    if (rec.user && rec.user !== 'unknown') bucket.users.add(rec.user.toLowerCase());
  }

  const sevRank = { critical: 0, high: 1, medium: 2, low: 3 };
  const discoveredApps = [...appBuckets.values()]
    .map((b) => ({ ...b, users: [...b.users].slice(0, 20) }))
    .sort((a, b) => sevRank[a.riskLevel] - sevRank[b.riskLevel] || b.requestCount - a.requestCount);

  return {
    sourceFormat,
    totalLinesParsed: records.length,
    uniqueUsers: allUsers.size,
    summary: {
      totalApps: discoveredApps.length,
      criticalCount: discoveredApps.filter((a) => a.riskLevel === 'critical').length,
      highCount: discoveredApps.filter((a) => a.riskLevel === 'high').length,
      mediumCount: discoveredApps.filter((a) => a.riskLevel === 'medium').length,
      lowCount: discoveredApps.filter((a) => a.riskLevel === 'low').length,
      publicRiskCount: discoveredApps.filter((a) => a.publicExposure).length,
    },
    discoveredApps,
  };
}
