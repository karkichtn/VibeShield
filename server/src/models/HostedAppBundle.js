import mongoose from 'mongoose';

const HostedAppBundleSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/,
    },
    appId: { type: mongoose.Schema.Types.ObjectId, ref: 'GovernedApp', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    htmlContent: { type: String, required: true, maxlength: 120_000 },
    allowedRoles: { type: [String], default: () => ['admin', 'reviewer', 'builder'] },
    isSample: { type: Boolean, default: false },
    publishedBy: { type: String, default: 'admin' },
    lastAccessedAt: { type: Date, default: null },
    accessCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

HostedAppBundleSchema.methods.toMeta = function toMeta() {
  return {
    id: String(this._id),
    slug: this.slug,
    appId: String(this.appId),
    title: this.title,
    allowedRoles: this.allowedRoles,
    isSample: this.isSample,
    publishedBy: this.publishedBy,
    lastAccessedAt: this.lastAccessedAt,
    accessCount: this.accessCount,
    updatedAt: this.updatedAt,
  };
};

export const HostedAppBundle =
  mongoose.models.HostedAppBundle || mongoose.model('HostedAppBundle', HostedAppBundleSchema);
