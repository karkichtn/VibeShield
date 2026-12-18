import mongoose from 'mongoose';

const AppApiKeySchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 100 },
    keyPrefix: { type: String, required: true, maxlength: 24 },
    keyHash: { type: String, required: true, unique: true, index: true },
    appId: { type: mongoose.Schema.Types.ObjectId, ref: 'GovernedApp', required: true, index: true },
    appName: { type: String, required: true, maxlength: 140 },
    vaultKeyName: { type: String, default: '', uppercase: true, trim: true, maxlength: 64 },
    allowedModels: { type: [String], default: () => ['gemini-3.5-flash-lite'] },
    status: { type: String, enum: ['active', 'revoked'], default: 'active', index: true },
    createdBy: { type: String, default: 'admin' },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

AppApiKeySchema.methods.toSafe = function toSafe() {
  return {
    id: String(this._id),
    label: this.label,
    keyPrefix: this.keyPrefix,
    appId: String(this.appId),
    appName: this.appName,
    vaultKeyName: this.vaultKeyName || '',
    allowedModels: this.allowedModels || [],
    status: this.status,
    createdBy: this.createdBy,
    lastUsedAt: this.lastUsedAt,
    createdAt: this.createdAt,
  };
};

export const AppApiKey = mongoose.models.AppApiKey || mongoose.model('AppApiKey', AppApiKeySchema);
