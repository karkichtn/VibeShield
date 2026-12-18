import mongoose from 'mongoose';

const CheckSampleSchema = new mongoose.Schema(
  {
    checkedAt: { type: Date, default: Date.now },
    ok: { type: Boolean, required: true },
    statusCode: { type: Number, default: 0 },
    latencyMs: { type: Number, default: 0 },
    error: { type: String, default: '', maxlength: 240 },
  },
  { _id: false }
);

const AppMonitorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    targetUrl: { type: String, required: true, trim: true, maxlength: 300 },
    appId: { type: mongoose.Schema.Types.ObjectId, ref: 'GovernedApp', default: null },
    enabled: { type: Boolean, default: true },
    status: { type: String, enum: ['healthy', 'degraded', 'down', 'unknown'], default: 'unknown' },
    consecutiveFailures: { type: Number, default: 0 },
    lastCheckedAt: { type: Date, default: null },
    lastStatusCode: { type: Number, default: 0 },
    lastLatencyMs: { type: Number, default: 0 },
    lastError: { type: String, default: '', maxlength: 300 },
    recentChecks: { type: [CheckSampleSchema], default: [] },
    createdBy: { type: String, default: 'admin' },
  },
  { timestamps: true }
);

export const AppMonitor = mongoose.models.AppMonitor || mongoose.model('AppMonitor', AppMonitorSchema);
