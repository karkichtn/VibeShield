import mongoose from 'mongoose';

const PolicyConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    blockOnCritical: { type: Boolean, default: true },
    blockOnHighCves: { type: Boolean, default: true },
    minScoreThreshold: { type: Number, min: 0, max: 100, default: 65 },
    requireReviewerApproval: { type: Boolean, default: true },
    defaultAppVisibility: { type: String, enum: ['private', 'workspace'], default: 'private' },
    allowedAiModels: {
      type: [String],
      default: () => ['gemini-3.5-flash-lite'],
    },
    monthlyAiBudgetCents: { type: Number, min: 0, max: 1_000_000, default: 500 },
    perAppAiBudgetCents: { type: Number, min: 0, max: 1_000_000, default: 100 },
    autoArchiveDays: { type: Number, min: 7, max: 730, default: 90 },
    deploymentTargetLabel: {
      type: String,
      trim: true,
      maxlength: 140,
      default: 'Own Cloud (AWS / GCP / Azure — IAM role pending)',
    },
    ssoModeLabel: {
      type: String,
      trim: true,
      maxlength: 140,
      default: 'Workspace session auth active (SAML/OIDC IdP ready)',
    },
    updatedBy: { type: String, default: 'system' },
  },
  { timestamps: true }
);

export const PolicyConfig =
  mongoose.models.PolicyConfig || mongoose.model('PolicyConfig', PolicyConfigSchema);
