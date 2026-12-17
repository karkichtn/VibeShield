import mongoose from 'mongoose';

const VaultSecretSchema = new mongoose.Schema(
  {
    keyName: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z][A-Z0-9_]{1,63}$/,
    },
    description: { type: String, default: '', trim: true, maxlength: 240 },
    environment: {
      type: String,
      enum: ['production', 'staging', 'development'],
      default: 'production',
    },
    encryptedValue: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    maskedPreview: { type: String, required: true, maxlength: 16 },
    attachedAppIds: { type: [mongoose.Schema.Types.ObjectId], ref: 'GovernedApp', default: [] },
    status: { type: String, enum: ['active', 'revoked'], default: 'active', index: true },
    createdBy: { type: String, default: 'admin' },
    rotatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

VaultSecretSchema.methods.toSafeMetadata = function toSafeMetadata() {
  return {
    id: String(this._id),
    keyName: this.keyName,
    description: this.description,
    environment: this.environment,
    maskedPreview: this.maskedPreview,
    attachedAppIds: (this.attachedAppIds || []).map(String),
    status: this.status,
    createdBy: this.createdBy,
    rotatedAt: this.rotatedAt,
    createdAt: this.createdAt,
  };
};

export const VaultSecret =
  mongoose.models.VaultSecret || mongoose.model('VaultSecret', VaultSecretSchema);
