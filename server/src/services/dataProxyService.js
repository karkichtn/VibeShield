import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { AppError } from '../utils/AppError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const DB_PATH = path.join(DATA_DIR, 'vibeshield-sandbox.sqlite');

const SAFE_IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/;
let dbInstance = null;

function initSandboxDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      status TEXT NOT NULL,
      total_cents INTEGER NOT NULL,
      internal_margin_pct REAL NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      vendor TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      payment_status TEXT NOT NULL,
      bank_last4 TEXT NOT NULL,
      due_date TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      company TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      tier TEXT NOT NULL,
      annual_value_cents INTEGER NOT NULL
    );
  `);

  const count = db.prepare('SELECT COUNT(*) AS c FROM orders').get().c;
  if (count === 0) {
    const insOrder = db.prepare(
      'INSERT INTO orders (id, tenant_id, customer_name, status, total_cents, internal_margin_pct, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insOrder.run(101, 'acme', 'Halden Fasteners', 'SHIPPED', 4231850, 28.4, '2026-12-10');
    insOrder.run(102, 'acme', 'Northwind Pumps', 'HOLD', 1184000, 31.2, '2026-12-12');
    insOrder.run(103, 'globex', 'Helios Labs', 'OPEN', 849000, 19.8, '2026-12-14');
    insOrder.run(104, 'initech', 'Redwood Logistics', 'SHIPPED', 2295000, 24.1, '2026-12-15');

    const insInv = db.prepare(
      'INSERT INTO invoices (id, tenant_id, vendor, amount_cents, payment_status, bank_last4, due_date) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insInv.run(201, 'acme', 'Apex Cloud Ops', 345000, 'PENDING', '4419', '2026-12-28');
    insInv.run(202, 'acme', 'Metro Freight', 98200, 'PAID', '8821', '2026-12-05');
    insInv.run(203, 'globex', 'Solstice Energy', 610000, 'OVERDUE', '1904', '2026-12-01');

    const insCust = db.prepare(
      'INSERT INTO customers (id, tenant_id, company, contact_email, tier, annual_value_cents) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insCust.run(301, 'acme', 'Halden Fasteners', 'ops@halden.example', 'Enterprise', 18000000);
    insCust.run(302, 'acme', 'Northwind Pumps', 'buyer@northwind.example', 'Mid-Market', 6400000);
    insCust.run(303, 'globex', 'Helios Labs', 'finance@helios.example', 'Enterprise', 24000000);
  }

  dbInstance = db;
  return db;
}

export function getSandboxSchemaSummary() {
  initSandboxDb();
  return {
    engine: 'sqlite-sandbox',
    label: 'Embedded Multi-Tenant Sandbox DB (fictional sample rows)',
    tenants: ['acme', 'globex', 'initech'],
    tables: [
      {
        tableName: 'orders',
        columns: ['id', 'tenant_id', 'customer_name', 'status', 'total_cents', 'internal_margin_pct', 'created_at'],
      },
      {
        tableName: 'invoices',
        columns: ['id', 'tenant_id', 'vendor', 'amount_cents', 'payment_status', 'bank_last4', 'due_date'],
      },
      {
        tableName: 'customers',
        columns: ['id', 'tenant_id', 'company', 'contact_email', 'tier', 'annual_value_cents'],
      },
    ],
  };
}

/**
 * Executes a strictly allowlisted, column-filtered, row-scoped parameterized SELECT
 * against the embedded relational sandbox DB. Rejects unapproved tables, columns, or writes.
 */
export function executeScopedDataQuery(policyDoc, { table, columns = [], tenantId, limit = 25 }) {
  const safeTable = String(table || '').trim();
  if (!SAFE_IDENT_RE.test(safeTable)) {
    throw new AppError(400, 'INVALID_TABLE', 'Invalid table identifier.');
  }

  const rule = (policyDoc.approvedTables || []).find((t) => t.tableName === safeTable);
  if (!rule) {
    throw new AppError(403, 'TABLE_DENIED', `Table "${safeTable}" is not approved under data policy "${policyDoc.name}".`);
  }

  const schema = getSandboxSchemaSummary().tables.find((t) => t.tableName === safeTable);
  if (!schema) {
    throw new AppError(
      404,
      'TABLE_NOT_IN_SANDBOX',
      `Live sandbox DB contains tables: orders, invoices, customers. "${safeTable}" is policy-only until connected to your live DB.`
    );
  }

  const allowedSet = new Set(
    rule.allowedColumns && rule.allowedColumns.length > 0 ? rule.allowedColumns : schema.columns
  );
  const requested = Array.isArray(columns) && columns.length > 0
    ? columns.map((c) => String(c).trim()).filter(Boolean)
    : [...allowedSet];

  for (const col of requested) {
    if (!SAFE_IDENT_RE.test(col)) {
      throw new AppError(400, 'INVALID_COLUMN', `Invalid column identifier "${col}".`);
    }
    if (!allowedSet.has(col)) {
      throw new AppError(
        403,
        'COLUMN_DENIED',
        `Column "${col}" is blocked by least-privilege policy on table "${safeTable}". Allowed: ${[...allowedSet].join(', ')}.`
      );
    }
    if (!schema.columns.includes(col)) {
      throw new AppError(400, 'UNKNOWN_COLUMN', `Column "${col}" does not exist on "${safeTable}".`);
    }
  }

  const scopeCol = SAFE_IDENT_RE.test(rule.rowScopeColumn || '') ? rule.rowScopeColumn : 'tenant_id';
  if (!schema.columns.includes(scopeCol)) {
    throw new AppError(400, 'INVALID_ROW_SCOPE', `Row-scope column "${scopeCol}" not present on table "${safeTable}".`);
  }

  const cleanTenant = String(tenantId || '').trim().toLowerCase();
  if (!cleanTenant) {
    throw new AppError(400, 'TENANT_SCOPE_REQUIRED', `Parameter tenantId is required to enforce RLS on "${scopeCol}".`);
  }

  const cappedLimit = Math.min(100, Math.max(1, Number.parseInt(String(limit || 25), 10) || 25));
  const db = initSandboxDb();
  const sql = `SELECT ${requested.join(', ')} FROM ${safeTable} WHERE ${scopeCol} = ? LIMIT ?`;
  const rows = db.prepare(sql).all(cleanTenant, cappedLimit);

  return {
    enforcedSqlPreview: `SELECT ${requested.join(', ')} FROM ${safeTable} WHERE ${scopeCol} = '${cleanTenant}' LIMIT ${cappedLimit}`,
    table: safeTable,
    allowedColumns: [...allowedSet],
    rowScope: { column: scopeCol, value: cleanTenant },
    rowCount: rows.length,
    rows,
  };
}
