import mongoose from 'mongoose';

const WebhookEventSchema = new mongoose.Schema(
  {
    eventType: { type: String, required: true, maxlength: 60 },
    repositoryName: { type: String, default: '', maxlength: 200 },
    repositoryUrl: { type: String, default: '', maxlength: 300 },
    branch: { type: String, default: '', maxlength: 120 },
    commitSha: { type: String, default: '', maxlength: 64 },
    verified: { type: Boolean, default: false },
    scanScore: { type: Number, default: null },
    policyGateStatus: { type: String, default: 'queued', maxlength: 40 },
    note: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true }
);

export const WebhookEvent = mongoose.models.WebhookEvent || mongoose.model('WebhookEvent', WebhookEventSchema);
