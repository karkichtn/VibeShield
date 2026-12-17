import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 180 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'reviewer', 'builder'], default: 'builder' },
    status: { type: String, enum: ['active', 'revoked'], default: 'active', index: true },
    lastLoginAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

UserSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    email: this.email,
    name: this.name,
    role: this.role,
    status: this.status,
    lastLoginAt: this.lastLoginAt,
    revokedAt: this.revokedAt,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.models.User || mongoose.model('User', UserSchema);
