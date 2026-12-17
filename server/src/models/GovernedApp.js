import mongoose from 'mongoose';

const DependencyVulnSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    packageName: { type: String, required: true },
    installedVersion: { type: String, default: '' },
    ecosystem: { type: String, default: 'npm' },
    severity: { type: String, enum: ['critical', 'high', 'medium', 'low'], default: 'medium' },
    summary: { type: String, default: '', maxlength: 400 },
    fixedVersion: { type: String, default: '' },
    upgradeCommand: { type: String, default: '' },
    referenceUrl: { type: String, default: '' },
  },
  { _id: false }
);

const GovernedAppSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    repositoryName: { type: String, default: '', trim: true, maxlength: 200 },
    repositoryUrl: { type: String, default: '', trim: true, maxlength: 300 },
    defaultBranch: { type: String, default: 'main', trim: true, maxlength: 120 },
    ownerEmail: { type: String, default: 'unassigned', trim: true, lowercase: true, maxlength: 180 },
    source: { type: String, enum: ['scan', 'shadow_ai', 'manual'], default: 'scan' },
    visibility: { type: String, enum: ['private', 'workspace', 'public_warning'], default: 'private' },
    environment: { type: String, enum: ['development', 'staging', 'production'], default: 'staging' },
    deploymentTarget: {
      type: String,
      trim: true,
      maxlength: 140,
      default: 'Own Cloud (AWS/GCP — IAM pending)',
    },
    status: {
      type: String,
      enum: ['pending_review', 'approved', 'blocked', 'archived'],
      default: 'pending_review',
      index: true,
    },
    policyGateStatus: {
      type: String,
      enum: ['pass', 'needs_review', 'blocked'],
      default: 'needs_review',
    },
    policyViolations: { type: [String], default: [] },
    latestScanHash: { type: String, default: null },
    latestScore: { type: Number, min: 0, max: 100, default: null },
    severityCounts: {
      critical: { type: Number, default: 0 },
      high: { type: Number, default: 0 },
      medium: { type: Number, default: 0 },
      low: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    dependencySummary: {
      status: { type: String, enum: ['pending', 'completed', 'no_manifests', 'unavailable'], default: 'pending' },
      totalPackages: { type: Number, default: 0 },
      vulnerableCount: { type: Number, default: 0 },
      criticalCount: { type: Number, default: 0 },
      highCount: { type: Number, default: 0 },
      vulnerabilities: { type: [DependencyVulnSchema], default: [] },
      checkedAt: { type: Date, default: null },
    },
    // Store secret key names only — never raw values
    secretNames: { type: [String], default: [] },
    dataSourceIds: { type: [mongoose.Schema.Types.ObjectId], ref: 'DataSourcePolicy', default: [] },
    allowedAiModels: { type: [String], default: () => ['gemini-3.5-flash-lite'] },
    monthlyAiBudgetCents: { type: Number, min: 0, max: 1_000_000, default: 100 },
    monthlyAiSpendCents: { type: Number, min: 0, default: 0 },
    reviewNote: { type: String, default: '', maxlength: 500 },
    reviewedBy: { type: String, default: null },
    reviewedAt: { type: Date, default: null },
    lastActivityAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export const GovernedApp =
  mongoose.models.GovernedApp || mongoose.model('GovernedApp', GovernedAppSchema);
