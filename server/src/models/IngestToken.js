import mongoose from 'mongoose';

const IngestTokenSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 100 },
    tokenPrefix: { type: String, required: true, maxlength: 24 },
    tokenHash: { type: String, required: true, unique: true, index: true },
    status: { type: String, enum: ['active', 'revoked'], default: 'active' },
    eventsIngested: { type: Number, default: 0 },
    lastUsedAt: { type: Date, default: null },
    createdBy: { type: String, default: 'admin' },
  },
  { timestamps: true }
);

export const IngestToken = mongoose.models.IngestToken || mongoose.model('IngestToken', IngestTokenSchema);
