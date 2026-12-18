import mongoose from 'mongoose';

const IncidentSchema = new mongoose.Schema(
  {
    monitorId: { type: mongoose.Schema.Types.ObjectId, ref: 'AppMonitor', required: true, index: true },
    monitorName: { type: String, required: true, maxlength: 120 },
    targetUrl: { type: String, required: true, maxlength: 300 },
    status: { type: String, enum: ['open', 'acknowledged', 'resolved'], default: 'open', index: true },
    severity: { type: String, enum: ['critical', 'high', 'medium'], default: 'high' },
    summary: { type: String, required: true, maxlength: 400 },
    errorSnippet: { type: String, default: '', maxlength: 1500 },
    statusCode: { type: Number, default: 0 },
    triage: {
      status: { type: String, enum: ['none', 'completed', 'unavailable'], default: 'none' },
      rootCause: { type: String, default: '' },
      impact: { type: String, default: '' },
      remediationSteps: { type: [String], default: [] },
      model: { type: String, default: '' },
      generatedAt: { type: Date, default: null },
    },
    openedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: String, default: null },
  },
  { timestamps: true }
);

export const Incident = mongoose.models.Incident || mongoose.model('Incident', IncidentSchema);
