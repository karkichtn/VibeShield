import mongoose from 'mongoose';

const ApprovedTableSchema = new mongoose.Schema(
  {
    tableName: { type: String, required: true, trim: true, maxlength: 80 },
    allowedColumns: { type: [String], default: [] },
    rowScopeColumn: { type: String, default: 'tenant_id', trim: true, maxlength: 60 },
    accessMode: { type: String, enum: ['read', 'read_write'], default: 'read' },
  },
  { _id: false }
);

const DataSourcePolicySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
    engine: { type: String, enum: ['postgres', 'mysql', 'bigquery', 'api'], default: 'postgres' },
    hostLabel: { type: String, default: '', trim: true, maxlength: 160 },
    approvedTables: { type: [ApprovedTableSchema], default: [] },
    status: { type: String, enum: ['active', 'restricted'], default: 'active' },
    updatedBy: { type: String, default: 'admin' },
  },
  { timestamps: true }
);

export const DataSourcePolicy =
  mongoose.models.DataSourcePolicy || mongoose.model('DataSourcePolicy', DataSourcePolicySchema);
