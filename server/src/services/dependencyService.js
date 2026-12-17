import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const OSV_BATCH_URL = 'https://api.osv.dev/v1/querybatch';
const OSV_VULN_URL = 'https://api.osv.dev/v1/vulns/';
const MAX_PACKAGES = 80;
const MAX_ENRICH_VULNS = 18;

function cleanSemver(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^(?:workspace:|file:|link:|git\+|http:|https:|npm:|\*|latest|next|canary)/i.test(trimmed)) {
    return null;
  }
  const stripped = trimmed.replace(/^[~^>=<\s]+/, '').split(/\s+/)[0].replace(/\|\|.*$/, '').trim();
  return /^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(stripped) ? stripped : null;
}

export function parseDependencyManifests(manifests = {}) {
  const pkgMap = new Map();

  const addPkg = (ecosystem, name, version) => {
    if (pkgMap.size >= MAX_PACKAGES) return;
    if (!name || !version) return;
    const key = `${ecosystem}:${name}@${version}`;
    if (!pkgMap.has(key)) {
      pkgMap.set(key, { ecosystem, name, version });
    }
  };

  // Prefer pinned versions from package-lock.json when available
  if (manifests['package-lock.json']) {
    try {
      const lock = JSON.parse(manifests['package-lock.json']);
      if (lock?.packages && typeof lock.packages === 'object') {
        for (const [pkgPath, meta] of Object.entries(lock.packages)) {
          if (!pkgPath || pkgPath === '') continue;
          const parts = pkgPath.split('node_modules/');
          const pkgName = parts[parts.length - 1];
          if (pkgName && meta?.version && cleanSemver(meta.version)) {
            addPkg('npm', pkgName, cleanSemver(meta.version));
          }
        }
      } else if (lock?.dependencies && typeof lock.dependencies === 'object') {
        for (const [name, meta] of Object.entries(lock.dependencies)) {
          if (meta?.version && cleanSemver(meta.version)) {
            addPkg('npm', name, cleanSemver(meta.version));
          }
        }
      }
    } catch {
      logger.warn('Failed to parse package-lock.json manifest');
    }
  }

  // Fill direct deps from package.json
  if (manifests['package.json']) {
    try {
      const pkg = JSON.parse(manifests['package.json']);
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      for (const [name, rawVer] of Object.entries(deps)) {
        const ver = cleanSemver(rawVer);
        if (ver) addPkg('npm', name, ver);
      }
    } catch {
      logger.warn('Failed to parse package.json manifest');
    }
  }

  // Parse pinned Python requirements
  if (manifests['requirements.txt']) {
    const lines = String(manifests['requirements.txt']).split(/\r?\n/);
    for (const line of lines) {
      const cleaned = line.split('#')[0].trim();
      const match = cleaned.match(/^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*==\s*([0-9][0-9A-Za-z._-]*)/);
      if (match) {
        addPkg('PyPI', match[1].toLowerCase(), match[2]);
      }
    }
  }

  return [...pkgMap.values()];
}

function classifySeverity(vuln) {
  const dbSev = String(vuln?.database_specific?.severity || '').toUpperCase();
  if (dbSev === 'CRITICAL') return 'critical';
  if (dbSev === 'HIGH') return 'high';
  if (dbSev === 'MODERATE' || dbSev === 'MEDIUM') return 'medium';
  if (dbSev === 'LOW') return 'low';

  const summary = `${vuln?.summary || ''} ${vuln?.details || ''}`.toLowerCase();
  if (/remote code execution|rce|arbitrary code|critical|command injection|prototype pollution/.test(summary)) {
    return 'critical';
  }
  if (/sql injection|ssrf|privilege escalation|bypass|traversal|xss|denial of service/.test(summary)) {
    return 'high';
  }
  return 'medium';
}

function extractFixedVersion(vuln, packageName) {
  const affected = Array.isArray(vuln?.affected) ? vuln.affected : [];
  for (const a of affected) {
    if (a?.package?.name && a.package.name.toLowerCase() !== packageName.toLowerCase()) continue;
    const ranges = Array.isArray(a?.ranges) ? a.ranges : [];
    for (const r of ranges) {
      const events = Array.isArray(r?.events) ? r.events : [];
      for (const ev of events) {
        if (ev?.fixed) return String(ev.fixed);
      }
    }
  }
  return '';
}

function buildUpgradeCommand(ecosystem, packageName, fixedVersion) {
  if (!fixedVersion) return ecosystem === 'PyPI' ? `pip install --upgrade ${packageName}` : `npm update ${packageName}`;
  return ecosystem === 'PyPI'
    ? `pip install ${packageName}==${fixedVersion}`
    : `npm install ${packageName}@${fixedVersion}`;
}

export async function scanDependencyManifests(manifests = {}, fetchImpl = fetch) {
  const packages = parseDependencyManifests(manifests);
  if (packages.length === 0) {
    return {
      status: 'no_manifests',
      totalPackages: 0,
      vulnerableCount: 0,
      criticalCount: 0,
      highCount: 0,
      vulnerabilities: [],
      checkedAt: new Date(),
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.osvTimeoutMs || 12_000);
    let batchRes;
    try {
      batchRes = await fetchImpl(OSV_BATCH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queries: packages.map((p) => ({
            version: p.version,
            package: { name: p.name, ecosystem: p.ecosystem },
          })),
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (!batchRes.ok) {
      return {
        status: 'unavailable',
        totalPackages: packages.length,
        vulnerableCount: 0,
        criticalCount: 0,
        highCount: 0,
        vulnerabilities: [],
        checkedAt: new Date(),
      };
    }

    const data = await batchRes.json();
    const results = Array.isArray(data?.results) ? data.results : [];

    const matched = [];
    const seenIds = new Set();
    for (let i = 0; i < packages.length; i += 1) {
      const vulns = Array.isArray(results[i]?.vulns) ? results[i].vulns : [];
      for (const v of vulns) {
        if (!v?.id || seenIds.has(`${packages[i].name}:${v.id}`)) continue;
        seenIds.add(`${packages[i].name}:${v.id}`);
        matched.push({ pkg: packages[i], id: v.id });
      }
    }

    const toEnrich = matched.slice(0, MAX_ENRICH_VULNS);
    const enriched = await Promise.all(
      toEnrich.map(async ({ pkg, id }) => {
        let detail = null;
        try {
          const r = await fetchImpl(`${OSV_VULN_URL}${encodeURIComponent(id)}`);
          if (r.ok) detail = await r.json();
        } catch {
          detail = null;
        }
        const severity = classifySeverity(detail);
        const fixedVersion = extractFixedVersion(detail, pkg.name);
        return {
          id,
          packageName: pkg.name,
          installedVersion: pkg.version,
          ecosystem: pkg.ecosystem,
          severity,
          summary: String(detail?.summary || `Known vulnerability ${id} affecting ${pkg.name}@${pkg.version}`).slice(0, 380),
          fixedVersion,
          upgradeCommand: buildUpgradeCommand(pkg.ecosystem, pkg.name, fixedVersion),
          referenceUrl: `https://osv.dev/vulnerability/${encodeURIComponent(id)}`,
        };
      })
    );

    const sevOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    enriched.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

    return {
      status: 'completed',
      totalPackages: packages.length,
      vulnerableCount: matched.length,
      criticalCount: enriched.filter((v) => v.severity === 'critical').length,
      highCount: enriched.filter((v) => v.severity === 'high').length,
      vulnerabilities: enriched,
      checkedAt: new Date(),
    };
  } catch (err) {
    logger.warn('OSV dependency scan unavailable', { message: err?.message });
    return {
      status: 'unavailable',
      totalPackages: packages.length,
      vulnerableCount: 0,
      criticalCount: 0,
      highCount: 0,
      vulnerabilities: [],
      checkedAt: new Date(),
    };
  }
}
