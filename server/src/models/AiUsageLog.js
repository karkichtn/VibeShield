import mongoose from 'mongoose';

const AiUsageLogSchema = new mongoose.Schema(
  {
    actorEmail: { type: String, default: 'anonymous', maxlength: 180 },
    scanHash: { type: String, default: null },
    appId: { type: String, default: null },
    appName: { type: String, default: '', maxlength: 200 },
    model: { type: String, required: true, maxlength: 100 },
    promptTokens: { type: Number, default: 0 },
    completionTokens: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
    estimatedCostCents: { type: Number, default: 0 },
    latencyMs: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['allowed', 'blocked_model', 'blocked_budget', 'error'],
      required: true,
    },
    reason: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true }
);

AiUsageLogSchema.index({ createdAt: -1 });

export const AiUsageLog = mongoose.models.AiUsageLog || mongoose.model('AiUsageLog', AiUsageLogSchema);
