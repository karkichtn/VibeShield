import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function buildDependencyPatchPlan(app) {
  const vulns = (app.dependencySummary?.vulnerabilities || []).filter(
    (v) => v.fixedVersion && (v.ecosystem === 'npm' || v.ecosystem === 'PyPI')
  );

  const npmFixes = new Map();
  const pypiFixes = new Map();
  for (const v of vulns) {
    if (v.ecosystem === 'npm') npmFixes.set(v.packageName, v.fixedVersion);
    if (v.ecosystem === 'PyPI') pypiFixes.set(v.packageName, v.fixedVersion);
  }

  const diffLines = [];
  if (npmFixes.size > 0) {
    diffLines.push('--- a/package.json', '+++ b/package.json', '@@ dependencies @@');
    for (const [pkg, ver] of npmFixes.entries()) {
      diffLines.push(`-    "${pkg}": "<vulnerable>"`, `+    "${pkg}": "^${ver}"`);
    }
  }
  if (pypiFixes.size > 0) {
    diffLines.push('--- a/requirements.txt', '+++ b/requirements.txt', '@@ pinned packages @@');
    for (const [pkg, ver] of pypiFixes.entries()) {
      diffLines.push(`- ${pkg}==<vulnerable>`, `+ ${pkg}==${ver}`);
    }
  }

  const commands = [
    ...(npmFixes.size > 0 ? [`npm install ${[...npmFixes.entries()].map(([p, v]) => `${p}@${v}`).join(' ')}`] : []),
    ...(pypiFixes.size > 0 ? [`pip install ${[...pypiFixes.entries()].map(([p, v]) => `${p}==${v}`).join(' ')}`] : []),
  ];

  return {
    patchableCount: npmFixes.size + pypiFixes.size,
    npmFixes: Object.fromEntries(npmFixes),
    pypiFixes: Object.fromEntries(pypiFixes),
    unifiedDiff: diffLines.length > 0 ? diffLines.join('\n') : '# No patchable OSV CVEs with fixedVersion found for this app.',
    commands,
    canOpenGithubPr: Boolean(env.githubToken && app.repositoryUrl?.startsWith('https://github.com/')),
  };
}

export async function openGitHubPatchPr(app, patchPlan) {
  if (!env.githubToken) {
    throw new AppError(
      503,
      'GITHUB_TOKEN_REQUIRED',
      'Configure GITHUB_TOKEN (with repo pull_requests write scope) in server/.env to open automated patch PRs.'
    );
  }
  if (patchPlan.patchableCount === 0) {
    throw new AppError(400, 'NOTHING_TO_PATCH', 'No patchable CVE upgrades with known fixed versions exist for this app.');
  }
  const match = String(app.repositoryUrl || '').match(/^https:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  if (!match) {
    throw new AppError(400, 'INVALID_REPO_URL', 'App does not have a valid GitHub repository URL.');
  }
  const [, owner, repo] = match;
  const baseBranch = app.defaultBranch || 'main';
  const branchName = `vibeshield/auto-patch-${Date.now()}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${env.githubToken}`,
    'User-Agent': 'VibeShield-AutoPatch/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };

  // 1. Get base branch SHA
  const refRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(baseBranch)}`, { headers });
  if (!refRes.ok) throw new AppError(refRes.status, 'GITHUB_REF_ERROR', `Failed to read branch ${baseBranch} (HTTP ${refRes.status}).`);
  const refJson = await refRes.json();
  const baseSha = refJson.object.sha;

  // 2. Create patch branch
  const mkRef = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/refs`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: baseSha }),
  });
  if (!mkRef.ok) throw new AppError(mkRef.status, 'GITHUB_BRANCH_ERROR', `Could not create branch ${branchName} (verify token write scope).`);

  // 3. Patch package.json when npm fixes exist
  if (Object.keys(patchPlan.npmFixes).length > 0) {
    const pkgRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/package.json?ref=${encodeURIComponent(branchName)}`, { headers });
    if (pkgRes.ok) {
      const pkgMeta = await pkgRes.json();
      const pkgJson = JSON.parse(Buffer.from(pkgMeta.content, 'base64').toString('utf8'));
      for (const [dep, fixedVer] of Object.entries(patchPlan.npmFixes)) {
        if (pkgJson.dependencies?.[dep]) pkgJson.dependencies[dep] = `^${fixedVer}`;
        if (pkgJson.devDependencies?.[dep]) pkgJson.devDependencies[dep] = `^${fixedVer}`;
      }
      await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/package.json`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          message: 'chore(security): bump vulnerable dependencies (VibeShield)',
          content: Buffer.from(JSON.stringify(pkgJson, null, 2) + '\n', 'utf8').toString('base64'),
          sha: pkgMeta.sha,
          branch: branchName,
        }),
      });
    }
  }

  // 4. Open PR
  const prRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      title: `fix(security): patch ${patchPlan.patchableCount} vulnerable dependency version(s)`,
      head: branchName,
      base: baseBranch,
      body: [
        'Automated dependency patch generated by **VibeShield Control Plane** using OSV.dev advisories.',
        '',
        '```diff',
        patchPlan.unifiedDiff,
        '```',
      ].join('\n'),
    }),
  });
  if (!prRes.ok) throw new AppError(prRes.status, 'GITHUB_PR_ERROR', `Failed to open Pull Request (HTTP ${prRes.status}).`);
  const pr = await prRes.json();
  return { prUrl: pr.html_url, prNumber: pr.number, branch: branchName };
}
