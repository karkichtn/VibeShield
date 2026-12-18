import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { redactEvidence, shouldSuppressSecretFinding } from '../utils/redactor.js';
import { normalizeSeverity, SEVERITY_ORDER } from '../utils/scoring.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const RULES_FILE_PATH = path.resolve(__dirname, '../../rules/vibeshield.yml');

const MAX_OUTPUT_BYTES = 5 * 1024 * 1024; // 5 MB

function buildMinimalEnv() {
  return {
    PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
    HOME: process.env.HOME || '/tmp',
    LANG: 'C.UTF-8',
    LC_ALL: 'C.UTF-8',
    SEMGREP_SEND_METRICS: 'off',
    SEMGREP_ENABLE_VERSION_CHECK: '0',
    PYTHONUNBUFFERED: '1',
  };
}

function runProcess(binary, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let settled = false;
    let timedOut = false;

    const child = spawn(binary, args, {
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: buildMinimalEnv(),
    });

    const killTimer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      setTimeout(() => {
        if (!settled) {
          child.kill('SIGKILL');
        }
      }, 3000).unref();
    }, timeoutMs);

    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(killTimer);
      fn(value);
    };

    child.stdout.on('data', (chunk) => {
      stdoutBytes += chunk.length;
      if (stdoutBytes <= MAX_OUTPUT_BYTES) {
        stdout += chunk.toString('utf8');
      }
    });

    child.stderr.on('data', (chunk) => {
      stderrBytes += chunk.length;
      if (stderrBytes <= MAX_OUTPUT_BYTES) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      finish(reject, err);
    });

    child.on('close', (code, signal) => {
      finish(resolve, { code, signal, stdout, stderr, timedOut, outputTruncated: stdoutBytes > MAX_OUTPUT_BYTES });
    });
  });
}

let cachedSemgrepStatus = { available: false, version: null, checking: true };
let semgrepProbeInFlight = null;
let semgrepLastCheckedAt = 0;
const SEMGREP_CACHE_TTL_MS = 5 * 60 * 1000;

export async function checkSemgrepAvailability() {
  try {
    const result = await runProcess(env.semgrepPath, ['--version'], 25_000);
    if (result.code === 0 && result.stdout.trim()) {
      const status = { available: true, version: result.stdout.trim().split('\n')[0].trim() };
      cachedSemgrepStatus = status;
      semgrepLastCheckedAt = Date.now();
      return status;
    }
    const status = { available: false, version: null, reason: result.stderr.trim() || 'Non-zero exit code' };
    cachedSemgrepStatus = status;
    semgrepLastCheckedAt = Date.now();
    return status;
  } catch (err) {
    const status =
      err?.code === 'ENOENT'
        ? { available: false, version: null, reason: 'Semgrep CLI not found on PATH' }
        : { available: false, version: null, reason: err.message };
    cachedSemgrepStatus = status;
    semgrepLastCheckedAt = Date.now();
    return status;
  }
}

export function warmSemgrepCheck() {
  if (semgrepProbeInFlight) return semgrepProbeInFlight;
  semgrepProbeInFlight = checkSemgrepAvailability().finally(() => {
    semgrepProbeInFlight = null;
  });
  return semgrepProbeInFlight;
}

export function getCachedSemgrepStatus() {
  const stale = Date.now() - semgrepLastCheckedAt > SEMGREP_CACHE_TTL_MS;
  if (stale && !semgrepProbeInFlight) {
    // Refresh asynchronously so /api/health always responds in < 2ms (never blocks Render probes)
    warmSemgrepCheck().catch(() => {});
  }
  return cachedSemgrepStatus;
}

async function readLineExcerpt(targetDir, rawFilePath, startLine, endLine) {
  try {
    const resolved = path.isAbsolute(rawFilePath)
      ? path.resolve(rawFilePath)
      : path.resolve(targetDir, rawFilePath);

    if (!resolved.startsWith(`${targetDir}${path.sep}`)) {
      return '';
    }

    const content = await fs.readFile(resolved, 'utf8');
    const lines = content.split(/\r?\n/);
    const from = Math.max(0, (Number(startLine) || 1) - 1);
    const to = Math.min(lines.length, Math.max(from + 1, Math.min(from + 3, Number(endLine) || from + 1)));
    return lines.slice(from, to).join('\n');
  } catch {
    return '';
  }
}

function normalizeRuleId(rawCheckId) {
  const str = String(rawCheckId || 'vibeshield.unknown');
  const idx = str.indexOf('vibeshield.');
  return idx >= 0 ? str.slice(idx) : str;
}

function buildFindingId(ruleId, filePath, line) {
  return crypto
    .createHash('sha256')
    .update(`${ruleId}:${filePath}:${line}`)
    .digest('hex')
    .slice(0, 12);
}

function formatRuleTitle(ruleId) {
  const leaf = String(ruleId || 'security-finding').split('.').pop() || 'security-finding';
  return leaf
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Runs Semgrep CLI deterministically against an isolated temp directory using local VibeShield rules.
 * Never fakes a scan if Semgrep is unavailable.
 */
export async function runSemgrepScan(tempDir) {
  try {
    await fs.access(RULES_FILE_PATH);
  } catch {
    throw new AppError(
      500,
      'RULES_MISSING',
      'VibeShield Semgrep rule file (server/rules/vibeshield.yml) is missing on the server.'
    );
  }

  const args = [
    '--config',
    RULES_FILE_PATH,
    '--json',
    '--no-git-ignore',
    '--metrics=off',
    '--quiet',
    '--timeout',
    '15',
    '--max-target-bytes',
    String(env.maxFileBytes),
    tempDir,
  ];

  let result;
  try {
    result = await runProcess(env.semgrepPath, args, env.semgrepTimeoutMs);
  } catch (err) {
    if (err?.code === 'ENOENT') {
      throw new AppError(
        503,
        'SEMGREP_UNAVAILABLE',
        'Semgrep CLI is not installed on this server. Install Semgrep (e.g., pipx install semgrep or brew install semgrep) or run the backend with server/Dockerfile.'
      );
    }
    throw new AppError(500, 'SEMGREP_EXECUTION_FAILED', `Failed to start Semgrep scanner: ${err.message}`);
  }

  if (result.timedOut) {
    throw new AppError(
      504,
      'SEMGREP_TIMEOUT',
      'Static analysis timed out before completing. Try a smaller repository.'
    );
  }

  if (result.outputTruncated) {
    throw new AppError(
      422,
      'SCAN_OUTPUT_TOO_LARGE',
      'Scanner produced more output than the MVP safety limit allows.'
    );
  }

  // Semgrep exits 0 (no findings) or 1 (findings found when using --error); >1 indicates error
  let parsed;
  try {
    parsed = JSON.parse(result.stdout || '{}');
  } catch {
    logger.error('Failed to parse Semgrep JSON output', {
      exitCode: result.code,
      stderrPreview: result.stderr.slice(0, 300),
    });
    throw new AppError(
      502,
      'SEMGREP_PARSE_ERROR',
      'Semgrep exited without valid JSON output. Check server Semgrep installation and rule syntax.'
    );
  }

  if (result.code !== 0 && result.code !== 1 && !Array.isArray(parsed.results)) {
    throw new AppError(
      502,
      'SEMGREP_FAILED',
      `Semgrep failed with exit code ${result.code}. ${result.stderr.trim().slice(0, 200)}`
    );
  }

  const rawResults = Array.isArray(parsed.results) ? parsed.results : [];
  const findings = [];
  const seenKeys = new Set();

  for (const item of rawResults) {
    const ruleId = normalizeRuleId(item.check_id);
    const absoluteOrRel = String(item.path || '');
    const relativePath = path
      .relative(tempDir, path.resolve(tempDir, absoluteOrRel))
      .replace(/\\/g, '/');

    if (!relativePath || relativePath.startsWith('..')) continue;

    const line = Math.max(1, Number(item.start?.line) || 1);
    const endLine = Math.max(line, Number(item.end?.line) || line);
    const column = Math.max(1, Number(item.start?.col) || 1);

    const dedupeKey = `${ruleId}:${relativePath}:${line}`;
    if (seenKeys.has(dedupeKey)) continue;

    const localExcerpt = await readLineExcerpt(tempDir, absoluteOrRel, line, endLine);
    const fallbackLines =
      typeof item.extra?.lines === 'string' && item.extra.lines !== 'requires login'
        ? item.extra.lines
        : '';
    const rawEvidence = localExcerpt || fallbackLines;

    if (shouldSuppressSecretFinding(ruleId, rawEvidence)) {
      continue;
    }

    seenKeys.add(dedupeKey);

    const metadata = item.extra?.metadata || {};
    const severity = normalizeSeverity(metadata.vibeshieldSeverity || item.extra?.severity);

    findings.push({
      id: buildFindingId(ruleId, relativePath, line),
      ruleId,
      title: String(metadata.title || formatRuleTitle(ruleId)),
      severity,
      category: String(metadata.category || 'Application Security'),
      filePath: relativePath,
      line,
      column,
      evidence: redactEvidence(rawEvidence) || '[Evidence unavailable]',
      explanation: String(
        metadata.explanation || item.extra?.message || 'Potential security issue detected by static analysis.'
      ),
      recommendedFix: String(
        metadata.recommendedFix || 'Review this code path and apply secure coding controls.'
      ),
      cwe: metadata.cwe ? String(metadata.cwe) : null,
      owaspReference: metadata.owaspReference ? String(metadata.owaspReference) : null,
    });
  }

  findings.sort((a, b) => {
    const sevDiff = SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity);
    if (sevDiff !== 0) return sevDiff;
    return a.filePath.localeCompare(b.filePath) || a.line - b.line;
  });

  return {
    findings,
    scannerErrorsCount: Array.isArray(parsed.errors) ? parsed.errors.length : 0,
  };
}
