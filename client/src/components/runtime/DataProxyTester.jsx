import { Play, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '../Badge';
import { api } from '../../services/api';

export function DataProxyTester({ sources }) {
  const [schema, setSchema] = useState(null);
  const [sourceId, setSourceId] = useState('');
  const [table, setTable] = useState('orders');
  const [columns, setColumns] = useState('id, tenant_id, status, total_cents');
  const [tenantId, setTenantId] = useState('acme');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getDataSandboxSchema().then(setSchema).catch(() => {});
  }, []);

  useEffect(() => {
    if (!sourceId && sources?.length > 0) setSourceId(sources[0].id);
  }, [sources, sourceId]);

  const handleRun = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);
    try {
      const res = await api.queryDataProxy(sourceId, {
        table,
        columns: columns.split(',').map((s) => s.trim()).filter(Boolean),
        tenantId,
        limit: 20,
      });
      setResult(res);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={15} style={{ color: 'var(--emerald)' }} /> Live Row-Scoped Data Proxy
          </h2>
          <p className="card-subtitle">
            Executes real parameterized SQLite queries enforcing your policy’s allowed tables, columns, and <code>tenant_id</code> scope. Try requesting <code>internal_margin_pct</code> to test live blocking.
          </p>
        </div>
        <Badge variant="medium">{schema?.label || 'Embedded Sandbox SQLite'}</Badge>
      </div>

      {sources.length === 0 ? (
        <div className="ctrl-mono-dim">Create an approved data source above first (e.g., table <code>orders</code>).</div>
      ) : (
        <form onSubmit={handleRun} className="ctrl-form-grid-4" style={{ alignItems: 'end' }}>
          <label className="ctrl-field">
            <span>Policy source</span>
            <select className="ctrl-input" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="ctrl-field">
            <span>Table</span>
            <select className="ctrl-input" value={table} onChange={(e) => setTable(e.target.value)}>
              {(schema?.tables || [{ tableName: 'orders' }]).map((t) => (
                <option key={t.tableName} value={t.tableName}>{t.tableName}</option>
              ))}
            </select>
          </label>
          <label className="ctrl-field">
            <span>Tenant scope (RLS)</span>
            <select className="ctrl-input" value={tenantId} onChange={(e) => setTenantId(e.target.value)}>
              {(schema?.tenants || ['acme', 'globex', 'initech']).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary btn-sm" style={{ height: 38 }}>
            <Play size={12} /> Run scoped query
          </button>
          <label className="ctrl-field" style={{ gridColumn: '1 / -1' }}>
            <span>Requested columns (comma-separated)</span>
            <input className="ctrl-input" value={columns} onChange={(e) => setColumns(e.target.value)} />
          </label>
        </form>
      )}

      {error && <div className="ctrl-banner err">{error}</div>}
      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="ctrl-mono-dim">
            Enforced SQL: <code style={{ color: 'var(--emerald)' }}>{result.enforcedSqlPreview}</code> ({result.rowCount} row(s))
          </div>
          <pre style={{ margin: 0, background: '#080b09', border: '1px solid var(--line-dim)', borderRadius: 8, padding: 12, fontSize: 11.5, overflowX: 'auto' }}>
            {JSON.stringify(result.rows, null, 2)}
          </pre>
        </div>
      )}
    </section>
  );
}
