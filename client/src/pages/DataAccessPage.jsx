import { Database, Download, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../components/Badge';
import { DataProxyTester } from '../components/runtime/DataProxyTester';
import { WorkspaceAuthGate } from '../components/WorkspaceAuthGate';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';

export function DataAccessPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [sources, setSources] = useState([]);
  const [name, setName] = useState('');
  const [engine, setEngine] = useState('postgres');
  const [hostLabel, setHostLabel] = useState('');
  const [tableName, setTableName] = useState('orders');
  const [allowedColumns, setAllowedColumns] = useState('id, tenant_id, status, total_cents');
  const [rowScopeColumn, setRowScopeColumn] = useState('tenant_id');
  const [accessMode, setAccessMode] = useState('read');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  const loadSources = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.listDataSources();
      setSources(res.sources || []);
    } catch (err) {
      setError(err.message);
    }
  }, [user]);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.createDataSource({
        name,
        engine,
        hostLabel,
        approvedTables: [
          {
            tableName: tableName.trim(),
            allowedColumns: allowedColumns.split(',').map((s) => s.trim()).filter(Boolean),
            rowScopeColumn: rowScopeColumn.trim() || 'tenant_id',
            accessMode,
          },
        ],
      });
      setName('');
      setHostLabel('');
      setFeedback('Created approved data source policy. Download Postgres RLS SQL to enforce natively in your DB.');
      await loadSources();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id, n) => {
    try {
      await api.deleteDataSource(id);
      setFeedback(`Removed data source policy ${n}.`);
      await loadSources();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadSql = async (s) => {
    try {
      await api.downloadRlsSql(s.id, s.name);
      setFeedback(`Downloaded least-privilege Postgres RLS SQL for ${s.name}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <DashboardLayout title="Data Access & RLS" crumb="Governance" health={health}>
      {!user ? (
        <WorkspaceAuthGate
          featureTitle="Granular Data Sources & Row-Level Security"
          featureDesc="Define IT-approved tables, allowed columns, and row-scope isolation rules — then export enforceable Postgres RLS SQL policies."
        />
      ) : (
        <div className="page-stack animate-in">
          <div className="ops-header">
            <div>
              <span className="kicker">Least-Privilege Data Governance</span>
              <h1 className="page-title" style={{ marginTop: 6 }}>Data Sources & RLS Policies</h1>
              <p className="page-subtitle">
                Restrict apps to approved tables, columns, and row-level scopes without exposing raw database credentials.
              </p>
            </div>
            <Badge variant="safe">Generates Postgres RLS SQL</Badge>
          </div>

          {feedback && <div className="ctrl-banner ok">{feedback}</div>}
          {error && <div className="ctrl-banner err">{error}</div>}

          {isAdmin && (
            <form onSubmit={handleCreate} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Plus size={15} style={{ color: 'var(--emerald)' }} /> Define approved data source
              </h2>
              <div className="ctrl-form-grid-3">
                <label className="ctrl-field">
                  <span>Source name</span>
                  <input className="ctrl-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="prod_finance_ro" />
                </label>
                <label className="ctrl-field">
                  <span>Engine</span>
                  <select className="ctrl-input" value={engine} onChange={(e) => setEngine(e.target.value)}>
                    <option value="postgres">postgres</option>
                    <option value="mysql">mysql</option>
                    <option value="bigquery">bigquery</option>
                    <option value="api">api</option>
                  </select>
                </label>
                <label className="ctrl-field">
                  <span>Host label (non-secret)</span>
                  <input className="ctrl-input" value={hostLabel} onChange={(e) => setHostLabel(e.target.value)} placeholder="rds-finance-replica.internal" />
                </label>
              </div>
              <div className="ctrl-form-grid-4">
                <label className="ctrl-field">
                  <span>Table name</span>
                  <input className="ctrl-input" required value={tableName} onChange={(e) => setTableName(e.target.value)} />
                </label>
                <label className="ctrl-field">
                  <span>Allowed columns</span>
                  <input className="ctrl-input" value={allowedColumns} onChange={(e) => setAllowedColumns(e.target.value)} />
                </label>
                <label className="ctrl-field">
                  <span>Row-scope column</span>
                  <input className="ctrl-input" value={rowScopeColumn} onChange={(e) => setRowScopeColumn(e.target.value)} />
                </label>
                <label className="ctrl-field">
                  <span>Access mode</span>
                  <select className="ctrl-input" value={accessMode} onChange={(e) => setAccessMode(e.target.value)}>
                    <option value="read">read-only</option>
                    <option value="read_write">read + write</option>
                  </select>
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Database size={13} /> Save data policy
                </button>
              </div>
            </form>
          )}

          <div className="findings-list">
            {sources.map((s) => (
              <div key={s.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontFamily: 'var(--font-display)', fontSize: 16 }}>{s.name}</strong>
                      <Badge variant="safe">{s.engine}</Badge>
                    </div>
                    <span className="ctrl-mono-dim">{s.hostLabel || 'Internal cluster'} · updated by {s.updatedBy}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownloadSql(s)}>
                      <Download size={12} /> Export RLS SQL
                    </button>
                    {isAdmin && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDelete(s.id, s.name)} aria-label={`Delete ${s.name}`}>
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
                {(s.approvedTables || []).map((t, idx) => (
                  <div key={idx} className="ctrl-cve-pill" style={{ flexWrap: 'wrap' }}>
                    <Badge variant="low">{t.accessMode}</Badge>
                    <code>public.{t.tableName}</code>
                    <span className="ctrl-mono-dim">cols: {(t.allowedColumns || []).join(', ') || '*'}</span>
                    <span className="ctrl-mono-dim">row scope: <code>{t.rowScopeColumn}</code></span>
                  </div>
                ))}
              </div>
            ))}
            {sources.length === 0 && (
              <div className="panel" style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 24 }}>
                No approved data source policies defined yet.
              </div>
            )}
          </div>

          <DataProxyTester sources={sources} />
        </div>
      )}
    </DashboardLayout>
  );
}
