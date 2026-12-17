import mongoose from 'mongoose';

const AuditEventSchema = new mongoose.Schema(
  {
    actorId: { type: String, default: null },
    actorEmail: { type: String, default: 'anonymous', maxlength: 180 },
    actorRole: { type: String, default: 'visitor', maxlength: 40 },
    action: { type: String, required: true, index: true, maxlength: 80 },
    targetType: { type: String, default: '', maxlength: 60 },
    targetId: { type: String, default: '', maxlength: 120 },
    targetName: { type: String, default: '', maxlength: 200 },
    summary: { type: String, required: true, maxlength: 500 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

AuditEventSchema.index({ createdAt: -1 });

export const AuditEvent = mongoose.models.AuditEvent || mongoose.model('AuditEvent', AuditEventSchema);
