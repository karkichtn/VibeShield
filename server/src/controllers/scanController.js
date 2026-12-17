import crypto from 'node:crypto';
import { isDatabaseConnected } from '../config/db.js';
import { Scan } from '../models/Scan.js';
import { runGovernedAiAnalysis } from '../services/aiGatewayService.js';
import { logAuditEvent } from '../services/auditService.js';
import { scanDependencyManifests } from '../services/dependencyService.js';
import { fetchRepositoryToTempDir } from '../services/githubService.js';
import { evaluatePolicy, getOrCreatePolicy, syncScanToGovernedApp } from '../services/policyService.js';
import { runSemgrepScan } from '../services/semgrepService.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { calculateSecurityScore, SCORE_DISCLAIMER } from '../utils/scoring.js';

function hashAccessToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function generateAccessToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return { rawToken, tokenHash: hashAccessToken(rawToken) };
}

function assertDatabaseReady() {
  if (!isDatabaseConnected()) {
    throw new AppError(
      503,
      'DATABASE_UNAVAILABLE',
      'Database connection is unavailable. Ensure MongoDB is running and MONGODB_URI is configured in server/.env.'
    );
  }
}

export async function createScan(req, res) {
  assertDatabaseReady();

  const repo = req.validatedRepo;
  let fetched = null;

  try {
    logger.info('Starting repository scan', { repository: repo.fullName });

    fetched = await fetchRepositoryToTempDir(repo);
    const [{ findings, scannerErrorsCount }, dependencies, policy] = await Promise.all([
      runSemgrepScan(fetched.tempDir),
      scanDependencyManifests(fetched.manifests),
      getOrCreatePolicy(),
    ]);
    const scoring = calculateSecurityScore(findings);
    const policyEvaluation = evaluatePolicy(
      { score: scoring.score, severityCounts: scoring.severityCounts, dependencySummary: dependencies },
      policy
    );

    const { rawToken, tokenHash } = generateAccessToken();

    const scanDoc = await Scan.create({
      repositoryName: fetched.repositoryName,
      repositoryUrl: fetched.repositoryUrl,
      defaultBranch: fetched.defaultBranch,
      scannedAt: new Date(),
      filesScanned: fetched.filesScanned,
      totalBytesScanned: fetched.totalBytesScanned,
      truncated: fetched.truncated,
      skippedFiles: fetched.skippedFiles,
      scannerErrorsCount,
      score: scoring.score,
      scoreLabel: scoring.scoreLabel,
      severityCounts: scoring.severityCounts,
      findings,
      dependencies,
      policyEvaluation,
      aiAnalysis: {
        status: findings.length === 0 ? 'no_findings' : 'pending',
        model: null,
        generatedAt: findings.length === 0 ? new Date() : null,
        executiveSummary:
          findings.length === 0
            ? 'Zero matches from VibeShield’s static-analysis rules across the scanned files. Remember this does not guarantee complete security.'
            : '',
        overallRiskAssessment:
          findings.length === 0
            ? SCORE_DISCLAIMER
            : '',
        topPriorities: [],
        findingAnalyses: [],
      },
      disclaimer: SCORE_DISCLAIMER,
      accessTokenHash: tokenHash,
    });

    await syncScanToGovernedApp(scanDoc, tokenHash, policy, req.user?.email || 'unassigned');
    await logAuditEvent({
      user: req.user || null,
      action: 'scan.created',
      targetType: 'scan',
      targetName: fetched.repositoryName,
      summary: `Scanned ${fetched.repositoryName}: score ${scoring.score}/100, ${findings.length} finding(s), ${dependencies.vulnerableCount} CVE(s), gate=${policyEvaluation.status}`,
      metadata: {
        score: scoring.score,
        findings: findings.length,
        cves: dependencies.vulnerableCount,
        policyGate: policyEvaluation.status,
      },
    });

    logger.info('Scan completed and saved', {
      repository: fetched.repositoryName,
      filesScanned: fetched.filesScanned,
      findingsCount: findings.length,
      score: scoring.score,
      token: rawToken,
    });

    return res.status(201).json({
      accessToken: rawToken,
      scan: scanDoc.toPublicReport(),
    });
  } finally {
    if (fetched?.cleanup) {
      await fetched.cleanup();
    }
  }
}

export async function getScanByToken(req, res) {
  assertDatabaseReady();

  const tokenHash = hashAccessToken(req.accessToken);
  const scanDoc = await Scan.findOne({ accessTokenHash: tokenHash });

  if (!scanDoc) {
    throw new AppError(404, 'SCAN_NOT_FOUND', 'Scan report not found or access token is invalid.');
  }

  return res.status(200).json({
    scan: scanDoc.toPublicReport(),
  });
}

export async function getScanHistory(req, res) {
  assertDatabaseReady();

  const tokens = req.historyTokens || [];
  if (tokens.length === 0) {
    return res.status(200).json({ scans: [] });
  }

  // Build hash -> caller-provided token lookup so we never reveal tokens to unauthorized callers
  const hashToToken = new Map();
  for (const token of tokens) {
    hashToToken.set(hashAccessToken(token), token);
  }

  const docs = await Scan.find({
    accessTokenHash: { $in: [...hashToToken.keys()] },
  })
    .sort({ scannedAt: -1 })
    .select(
      'repositoryName repositoryUrl defaultBranch scannedAt filesScanned truncated score scoreLabel severityCounts aiAnalysis.status accessTokenHash'
    )
    .lean();

  const scans = docs.map((doc) => ({
    accessToken: hashToToken.get(doc.accessTokenHash),
    repositoryName: doc.repositoryName,
    repositoryUrl: doc.repositoryUrl,
    defaultBranch: doc.defaultBranch,
    scannedAt: doc.scannedAt,
    filesScanned: doc.filesScanned,
    truncated: doc.truncated,
    score: doc.score,
    scoreLabel: doc.scoreLabel,
    severityCounts: doc.severityCounts,
    aiStatus: doc.aiAnalysis?.status || 'pending',
  }));

  return res.status(200).json({ scans });
}

export async function deleteScanByToken(req, res) {
  assertDatabaseReady();

  const tokenHash = hashAccessToken(req.accessToken);
  const deleted = await Scan.findOneAndDelete({ accessTokenHash: tokenHash });

  if (!deleted) {
    throw new AppError(404, 'SCAN_NOT_FOUND', 'Scan report not found or already deleted.');
  }

  logger.info('Scan deleted', { repository: deleted.repositoryName, token: req.accessToken });

  return res.status(200).json({ deleted: true });
}

export async function analyzeScan(req, res) {
  assertDatabaseReady();

  const tokenHash = hashAccessToken(req.accessToken);
  const scanDoc = await Scan.findOne({ accessTokenHash: tokenHash });

  if (!scanDoc) {
    throw new AppError(404, 'SCAN_NOT_FOUND', 'Scan report not found or access token is invalid.');
  }

  const force = Boolean(req.body?.force);
  if (!force && scanDoc.aiAnalysis?.status === 'completed') {
    return res.status(200).json({
      cached: true,
      aiAnalysis: scanDoc.aiAnalysis,
    });
  }

  const aiAnalysis = await runGovernedAiAnalysis({ scanDoc, scanHash: tokenHash, user: req.user || null });
  scanDoc.aiAnalysis = aiAnalysis;
  await scanDoc.save();

  logger.info('AI analysis completed', {
    repository: scanDoc.repositoryName,
    status: aiAnalysis.status,
    analysesCount: aiAnalysis.findingAnalyses.length,
    token: req.accessToken,
  });

  return res.status(200).json({
    cached: false,
    aiAnalysis: scanDoc.aiAnalysis,
  });
}
