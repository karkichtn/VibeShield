import mongoose from 'mongoose';

const FindingSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    ruleId: { type: String, required: true },
    title: { type: String, required: true },
    severity: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low'],
      required: true,
    },
    category: { type: String, default: 'Application Security' },
    filePath: { type: String, required: true },
    line: { type: Number, required: true, min: 1 },
    column: { type: Number, default: 1, min: 1 },
    evidence: { type: String, required: true, maxlength: 300 },
    explanation: { type: String, required: true },
    recommendedFix: { type: String, required: true },
    cwe: { type: String, default: null },
    owaspReference: { type: String, default: null },
  },
  { _id: false }
);

const FindingAnalysisSchema = new mongoose.Schema(
  {
    findingId: { type: String, required: true },
    simpleExplanation: { type: String, required: true },
    whyItMatters: { type: String, required: true },
    possibleImpact: { type: String, required: true },
    remediationSteps: { type: [String], default: [] },
    codeExample: { type: String, default: '' },
    priority: {
      type: String,
      enum: ['Immediate', 'High', 'Medium', 'Low'],
      default: 'Medium',
    },
    falsePositiveNote: { type: String, default: '' },
  },
  { _id: false }
);

const AiAnalysisSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['pending', 'completed', 'no_findings', 'unavailable'],
      default: 'pending',
    },
    model: { type: String, default: null },
    generatedAt: { type: Date, default: null },
    executiveSummary: { type: String, default: '' },
    overallRiskAssessment: { type: String, default: '' },
    topPriorities: { type: [String], default: [] },
    findingAnalyses: { type: [FindingAnalysisSchema], default: [] },
  },
  { _id: false }
);

const ScanSchema = new mongoose.Schema(
  {
    repositoryName: { type: String, required: true, trim: true, maxlength: 200 },
    repositoryUrl: { type: String, required: true, trim: true, maxlength: 300 },
    defaultBranch: { type: String, required: true, trim: true, maxlength: 120 },
    scannedAt: { type: Date, default: Date.now, index: true },
    filesScanned: { type: Number, required: true, min: 0 },
    totalBytesScanned: { type: Number, default: 0, min: 0 },
    truncated: { type: Boolean, default: false },
    skippedFiles: { type: Number, default: 0, min: 0 },
    scannerErrorsCount: { type: Number, default: 0, min: 0 },
    score: { type: Number, required: true, min: 0, max: 100 },
    scoreLabel: { type: String, required: true },
    severityCounts: {
      critical: { type: Number, default: 0 },
      high: { type: Number, default: 0 },
      medium: { type: Number, default: 0 },
      low: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    findings: { type: [FindingSchema], default: [] },
    aiAnalysis: {
      type: AiAnalysisSchema,
      default: () => ({ status: 'pending', findingAnalyses: [], topPriorities: [] }),
    },
    disclaimer: { type: String, required: true },
    dependencies: {
      status: {
        type: String,
        enum: ['pending', 'completed', 'no_manifests', 'unavailable'],
        default: 'no_manifests',
      },
      totalPackages: { type: Number, default: 0 },
      vulnerableCount: { type: Number, default: 0 },
      criticalCount: { type: Number, default: 0 },
      highCount: { type: Number, default: 0 },
      vulnerabilities: {
        type: [
          {
            id: String,
            packageName: String,
            installedVersion: String,
            ecosystem: String,
            severity: { type: String, enum: ['critical', 'high', 'medium', 'low'] },
            summary: String,
            fixedVersion: String,
            upgradeCommand: String,
            referenceUrl: String,
          },
        ],
        default: [],
      },
      checkedAt: { type: Date, default: null },
    },
    policyEvaluation: {
      status: { type: String, enum: ['pass', 'needs_review', 'blocked'], default: 'pass' },
      violations: { type: [String], default: [] },
      checkedAt: { type: Date, default: null },
    },
    // Cryptographically random 64-hex access token stored as SHA-256 hash so raw tokens are never exposed in DB dumps
    accessTokenHash: { type: String, required: true, unique: true, index: true },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

ScanSchema.methods.toPublicReport = function toPublicReport() {
  return {
    repositoryName: this.repositoryName,
    repositoryUrl: this.repositoryUrl,
    defaultBranch: this.defaultBranch,
    scannedAt: this.scannedAt,
    filesScanned: this.filesScanned,
    totalBytesScanned: this.totalBytesScanned,
    truncated: this.truncated,
    skippedFiles: this.skippedFiles,
    scannerErrorsCount: this.scannerErrorsCount,
    score: this.score,
    scoreLabel: this.scoreLabel,
    severityCounts: this.severityCounts,
    findings: this.findings,
    aiAnalysis: this.aiAnalysis,
    disclaimer: this.disclaimer,
    dependencies: this.dependencies || {
      status: 'no_manifests',
      totalPackages: 0,
      vulnerableCount: 0,
      criticalCount: 0,
      highCount: 0,
      vulnerabilities: [],
      checkedAt: null,
    },
    policyEvaluation: this.policyEvaluation || {
      status: 'pass',
      violations: [],
      checkedAt: null,
    },
  };
};

export const Scan = mongoose.models.Scan || mongoose.model('Scan', ScanSchema);
