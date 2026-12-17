import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

const GITHUB_API_BASE = 'https://api.github.com';
const ALLOWED_TARBALL_HOSTS = new Set(['codeload.github.com', 'api.github.com']);
const MAX_TARBALL_COMPRESSED_BYTES = 15 * 1024 * 1024; // 15 MB download ceiling
const MAX_TARBALL_DECOMPRESSED_BYTES = 45 * 1024 * 1024; // 45 MB zip-bomb defense

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'vendor',
  '.git',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.output',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
  '.tox',
  'target',
  'bin',
  'obj',
  '.cache',
  '.turbo',
  '.parcel-cache',
  '.idea',
  '.vscode',
  'pods',
  'bower_components',
  'storybook-static',
  '__snapshots__',
  'third_party',
  'generated',
]);

const EXCLUDED_FILENAMES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'cargo.lock',
  'gemfile.lock',
  'poetry.lock',
  'composer.lock',
  'pipfile.lock',
  'go.sum',
]);

const SUPPORTED_EXTENSIONS = new Set([
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.py',
  '.go',
  '.java',
  '.rb',
  '.php',
  '.cs',
  '.rs',
  '.c',
  '.cpp',
  '.h',
  '.hpp',
  '.sh',
  '.bash',
  '.zsh',
  '.yml',
  '.yaml',
  '.json',
  '.env',
  '.toml',
  '.ini',
  '.cfg',
  '.conf',
  '.xml',
  '.html',
  '.htm',
  '.vue',
  '.svelte',
  '.tf',
  '.tfvars',
  '.sql',
  '.properties',
]);

const SUPPORTED_BASENAMES = new Set([
  '.env',
  '.env.example',
  '.env.local',
  '.env.development',
  '.env.production',
  '.env.staging',
  'dockerfile',
  'docker-compose.yml',
  'docker-compose.yaml',
]);

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'VibeShield-Security-Auditor/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.githubToken) {
    headers.Authorization = `Bearer ${env.githubToken}`;
  }
  return headers;
}

function handleGitHubHttpStatus(response) {
  if (response.status === 404) {
    throw new AppError(
      404,
      'REPO_NOT_FOUND',
      'Public GitHub repository not found. Verify the URL and ensure the repository is public.'
    );
  }

  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    if (remaining === '0' || response.status === 429) {
      throw new AppError(
        429,
        'GITHUB_RATE_LIMITED',
        'GitHub API rate limit exceeded. Configure GITHUB_TOKEN on the server or try again later.'
      );
    }
    throw new AppError(
      403,
      'GITHUB_FORBIDDEN',
      'Access to this GitHub repository was denied. Only public repositories can be scanned.'
    );
  }

  if (!response.ok) {
    throw new AppError(502, 'GITHUB_API_ERROR', `GitHub API responded with HTTP ${response.status}.`);
  }
}

async function githubFetchJson(apiPath) {
  const url = `${GITHUB_API_BASE}${apiPath}`;
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: buildHeaders(),
      signal: AbortSignal.timeout(env.githubTimeoutMs),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new AppError(504, 'GITHUB_TIMEOUT', 'GitHub API request timed out. Please try again.');
    }
    throw new AppError(502, 'GITHUB_NETWORK_ERROR', 'Unable to reach GitHub API. Check network connectivity.');
  }

  handleGitHubHttpStatus(response);
  return response.json();
}

async function readStreamWithLimit(body, maxBytes, errorCode, errorMessage) {
  if (!body) {
    throw new AppError(502, 'GITHUB_API_ERROR', 'GitHub returned an empty response body.');
  }

  const chunks = [];
  let total = 0;

  for await (const chunk of body) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new AppError(413, errorCode, errorMessage);
    }
    chunks.push(buf);
  }

  return Buffer.concat(chunks, total);
}

async function downloadRepoTarball(owner, repo, defaultBranch) {
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);
  const encodedRef = encodeURIComponent(defaultBranch);
  const initialUrl = `${GITHUB_API_BASE}/repos/${encodedOwner}/${encodedRepo}/tarball/${encodedRef}`;

  let currentUrl = initialUrl;
  let response;

  // Follow up to 3 redirects strictly within GitHub's official tarball hosts (SSRF guard)
  for (let hop = 0; hop <= 3; hop += 1) {
    try {
      const headers =
        new URL(currentUrl).hostname === 'api.github.com'
          ? buildHeaders()
          : { 'User-Agent': 'VibeShield-Security-Auditor/1.0' };
      response = await fetch(currentUrl, {
        method: 'GET',
        headers,
        redirect: 'manual',
        signal: AbortSignal.timeout(env.githubTimeoutMs),
      });
    } catch (err) {
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        throw new AppError(504, 'GITHUB_TIMEOUT', 'GitHub repository download timed out. Please try again.');
      }
      throw new AppError(502, 'GITHUB_NETWORK_ERROR', 'Unable to download repository archive from GitHub.');
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new AppError(502, 'GITHUB_API_ERROR', 'GitHub redirect response was missing a Location header.');
      }
      let nextParsed;
      try {
        nextParsed = new URL(location, currentUrl);
      } catch {
        throw new AppError(502, 'GITHUB_API_ERROR', 'Invalid redirect URL returned by GitHub.');
      }
      if (nextParsed.protocol !== 'https:' || !ALLOWED_TARBALL_HOSTS.has(nextParsed.hostname.toLowerCase())) {
        throw new AppError(502, 'GITHUB_API_ERROR', 'Blocked unexpected redirect host during archive download.');
      }
      currentUrl = nextParsed.toString();
      continue;
    }

    handleGitHubHttpStatus(response);
    return readStreamWithLimit(
      response.body,
      MAX_TARBALL_COMPRESSED_BYTES,
      'REPO_TOO_LARGE',
      'Repository archive exceeds the MVP 15 MB download limit. Try a smaller repository.'
    );
  }

  throw new AppError(502, 'GITHUB_API_ERROR', 'Too many redirects while downloading repository archive.');
}

function readTarString(buffer, start, length) {
  const slice = buffer.subarray(start, start + length);
  const nulIdx = slice.indexOf(0);
  const end = nulIdx === -1 ? slice.length : nulIdx;
  return slice.subarray(0, end).toString('utf8');
}

function parseTarOctal(buffer, start, length) {
  const raw = readTarString(buffer, start, length).trim();
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 8);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function parsePaxHeaders(buf) {
  const text = buf.toString('utf8');
  const headers = {};
  let idx = 0;
  while (idx < text.length) {
    const space = text.indexOf(' ', idx);
    if (space === -1) break;
    const len = Number.parseInt(text.slice(idx, space), 10);
    if (!Number.isFinite(len) || len <= 0) break;
    const record = text.slice(space + 1, idx + len).replace(/\n$/, '');
    const eq = record.indexOf('=');
    if (eq > 0) {
      headers[record.slice(0, eq)] = record.slice(eq + 1);
    }
    idx += len;
  }
  return headers;
}

/**
 * Parses a POSIX ustar tar buffer safely in pure Node.js.
 * Skips symlinks, hardlinks, special files, binary content, and unsupported paths.
 */
export function extractFilesFromTarBuffer(tarBuffer) {
  const candidates = [];
  const manifests = {};
  let skippedFiles = 0;
  let offset = 0;
  let pendingLongName = null;
  let pendingPaxPath = null;

  while (offset + 512 <= tarBuffer.length) {
    const header = tarBuffer.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      break;
    }

    const nameField = readTarString(header, 0, 100);
    const size = parseTarOctal(header, 124, 12);
    const typeflag = String.fromCharCode(header[156] || 48);
    const prefixField = readTarString(header, 345, 155);

    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    const paddedSize = Math.ceil(size / 512) * 512;
    offset = dataStart + paddedSize;

    if (dataEnd > tarBuffer.length) {
      break;
    }

    if (typeflag === 'L') {
      pendingLongName = tarBuffer.subarray(dataStart, dataEnd).toString('utf8').replace(/\0+$/, '');
      continue;
    }

    if (typeflag === 'x') {
      const pax = parsePaxHeaders(tarBuffer.subarray(dataStart, dataEnd));
      if (pax.path) pendingPaxPath = pax.path;
      continue;
    }

    if (typeflag === 'g') {
      continue;
    }

    const rawPath =
      pendingPaxPath || pendingLongName || (prefixField ? `${prefixField}/${nameField}` : nameField);
    pendingLongName = null;
    pendingPaxPath = null;

    // Only regular files (skip symlinks '2', hardlinks '1', directories '5', devices, FIFOs)
    if (typeflag !== '0' && header[156] !== 0) {
      continue;
    }

    // Strip GitHub's single top-level <owner>-<repo>-<sha>/ directory
    const slashIdx = rawPath.indexOf('/');
    const relPath = slashIdx >= 0 ? rawPath.slice(slashIdx + 1) : rawPath;
    if (!relPath) continue;

    // Capture top-level dependency manifests (in memory only) for OSV CVE lookup
    const lowerRel = relPath.toLowerCase();
    if (
      (lowerRel === 'package.json' || lowerRel === 'package-lock.json' || lowerRel === 'requirements.txt') &&
      size > 0 &&
      size <= 512 * 1024
    ) {
      manifests[lowerRel] = Buffer.from(tarBuffer.subarray(dataStart, dataEnd)).toString('utf8');
    }

    if (!isSupportedRepoPath(relPath) || size === 0 || size > env.maxFileBytes) {
      skippedFiles += 1;
      continue;
    }

    const content = Buffer.from(tarBuffer.subarray(dataStart, dataEnd));
    if (content.includes(0)) {
      skippedFiles += 1;
      continue;
    }

    candidates.push({
      path: relPath,
      size: content.length,
      content,
      priority: scoreFilePriority(relPath),
    });
  }

  return { candidates, manifests, skippedFiles };
}

export function isSupportedRepoPath(filePath) {
  if (!filePath || typeof filePath !== 'string') return false;
  if (filePath.includes('\0') || filePath.startsWith('/')) return false;

  const normalized = filePath.replace(/\\/g, '/');
  const segments = normalized.split('/');

  for (const segment of segments) {
    if (!segment || segment === '.' || segment === '..') return false;
    if (EXCLUDED_DIRS.has(segment.toLowerCase())) return false;
  }

  const baseName = segments[segments.length - 1].toLowerCase();
  if (EXCLUDED_FILENAMES.has(baseName)) return false;
  if (
    baseName.endsWith('.min.js') ||
    baseName.endsWith('.min.css') ||
    baseName.endsWith('.bundle.js') ||
    baseName.endsWith('.map')
  ) {
    return false;
  }

  if (SUPPORTED_BASENAMES.has(baseName)) return true;

  const ext = path.posix.extname(baseName);
  return SUPPORTED_EXTENSIONS.has(ext);
}

function scoreFilePriority(filePath) {
  const lower = filePath.toLowerCase();
  const base = path.posix.basename(lower);
  let score = 0;

  if (/^(?:src|app|server|backend|api|lib|config|pages|routes|controllers|services|middleware)\//.test(lower)) {
    score += 40;
  }
  if (/\/(?:auth|security|crypto|config|env|db|database|secret|token|client|server)\b/.test(lower)) {
    score += 20;
  }
  if (!lower.includes('/')) {
    score += 15;
  }
  if (/\.(?:js|jsx|ts|tsx|mjs|cjs|py|go|php|rb|java)$/.test(lower)) {
    score += 25;
  }
  if (base.startsWith('.env') || base === 'dockerfile' || base.endsWith('.yml') || base.endsWith('.yaml')) {
    score += 18;
  }
  if (/(?:^|\/)(?:test|tests|__tests__|spec|docs|examples?|demo)\//.test(lower)) {
    score -= 25;
  }

  return score;
}

/**
 * Fetches metadata and a bounded tarball archive from a public GitHub repository
 * using only 2 REST API requests per scan, writing prioritized source files into an
 * isolated temporary directory without executing any repository code.
 */
export async function fetchRepositoryToTempDir({ owner, repo, url }) {
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);

  const repoMeta = await githubFetchJson(`/repos/${encodedOwner}/${encodedRepo}`);

  if (repoMeta.private) {
    throw new AppError(403, 'PRIVATE_REPO', 'Private repositories are not supported. Submit a public repository.');
  }

  const defaultBranch = String(repoMeta.default_branch || 'main');
  const fullName = String(repoMeta.full_name || `${owner}/${repo}`);

  const compressedTarball = await downloadRepoTarball(owner, repo, defaultBranch);

  let tarBuffer;
  try {
    tarBuffer = zlib.gunzipSync(compressedTarball, {
      maxOutputLength: MAX_TARBALL_DECOMPRESSED_BYTES,
    });
  } catch (err) {
    if (err?.code === 'ERR_BUFFER_TOO_LARGE') {
      throw new AppError(
        413,
        'REPO_TOO_LARGE',
        'Uncompressed repository archive exceeds the MVP 45 MB safety limit.'
      );
    }
    throw new AppError(502, 'GITHUB_ARCHIVE_ERROR', 'Failed to decompress repository archive from GitHub.');
  }

  const extracted = extractFilesFromTarBuffer(tarBuffer);
  const candidates = extracted.candidates;
  let skippedFiles = extracted.skippedFiles;

  candidates.sort((a, b) => b.priority - a.priority || a.path.localeCompare(b.path));

  const selected = [];
  let plannedBytes = 0;
  let truncated = false;

  for (const candidate of candidates) {
    if (selected.length >= env.maxFiles) {
      truncated = true;
      break;
    }
    if (plannedBytes + candidate.size > env.maxTotalBytes) {
      truncated = true;
      continue;
    }
    selected.push(candidate);
    plannedBytes += candidate.size;
  }

  if (selected.length === 0) {
    throw new AppError(
      422,
      'NO_SCANNABLE_FILES',
      'No supported source or configuration files were found within scan limits (max 60 files, 128 KB per file, 1 MB total).'
    );
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'vibeshield-scan-'));
  const cleanup = async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (err) {
      logger.warn('Failed to remove temporary scan directory', { message: err.message });
    }
  };

  try {
    let totalBytesWritten = 0;
    let filesWritten = 0;

    for (const item of selected) {
      const resolvedTarget = path.resolve(tempDir, item.path);
      if (!resolvedTarget.startsWith(`${tempDir}${path.sep}`)) {
        logger.warn('Blocked path traversal attempt in repo archive', { path: item.path });
        skippedFiles += 1;
        continue;
      }

      await fs.mkdir(path.dirname(resolvedTarget), { recursive: true });
      await fs.writeFile(resolvedTarget, item.content);
      totalBytesWritten += item.content.length;
      filesWritten += 1;
    }

    if (filesWritten === 0) {
      throw new AppError(
        422,
        'NO_SCANNABLE_FILES',
        'Repository files could not be extracted as valid text source files.'
      );
    }

    return {
      repositoryName: fullName,
      repositoryUrl: url,
      defaultBranch,
      filesScanned: filesWritten,
      totalBytesScanned: totalBytesWritten,
      truncated,
      skippedFiles,
      manifests: extracted.manifests || {},
      tempDir,
      cleanup,
    };
  } catch (err) {
    await cleanup();
    throw err;
  }
}
