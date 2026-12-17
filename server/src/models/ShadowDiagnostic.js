import mongoose from 'mongoose';

const DiscoveredShadowAppSchema = new mongoose.Schema(
  {
    domain: { type: String, required: true },
    platform: { type: String, required: true },
    category: { type: String, required: true },
    riskLevel: { type: String, enum: ['critical', 'high', 'medium', 'low'], required: true },
    requestCount: { type: Number, default: 1 },
    users: { type: [String], default: [] },
    publicExposure: { type: Boolean, default: false },
    sampleUrl: { type: String, default: '', maxlength: 300 },
    recommendation: { type: String, default: '' },
    onboardedAppId: { type: String, default: null },
  },
  { _id: false }
);

const ShadowDiagnosticSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 140 },
    sourceFormat: { type: String, enum: ['csv', 'json', 'lines'], default: 'lines' },
    totalLinesParsed: { type: Number, default: 0 },
    uniqueUsers: { type: Number, default: 0 },
    isSample: { type: Boolean, default: false },
    summary: {
      totalApps: { type: Number, default: 0 },
      criticalCount: { type: Number, default: 0 },
      highCount: { type: Number, default: 0 },
      mediumCount: { type: Number, default: 0 },
      lowCount: { type: Number, default: 0 },
      publicRiskCount: { type: Number, default: 0 },
    },
    discoveredApps: { type: [DiscoveredShadowAppSchema], default: [] },
    createdBy: { type: String, default: 'admin' },
  },
  { timestamps: true }
);

export const ShadowDiagnostic =
  mongoose.models.ShadowDiagnostic || mongoose.model('ShadowDiagnostic', ShadowDiagnosticSchema);
