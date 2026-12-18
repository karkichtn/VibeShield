import { Plus, Radio, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../Badge';
import { api } from '../../services/api';

export function ShadowIngestPanel({ isAdmin }) {
  const [tokens, setTokens] = useState([]);
  const [label, setLabel] = useState('Office DNS / Proxy Forwarder');
  const [newToken, setNewToken] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await api.listIngestTokens().catch(() => ({ tokens: [] }));
    setTokens(res.tokens || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.createIngestToken(label);
      setNewToken(res.rawToken);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRevoke = async (id) => {
    await api.revokeIngestToken(id).catch(() => {});
    await load();
  };

  return (
    <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Radio size={15} style={{ color: 'var(--emerald)' }} /> Live Network Stream Ingestion
          </h2>
          <p className="card-subtitle">
            Stream DNS/proxy events continuously to <code>POST /api/shadow/ingest</code> so the "Live Network Stream" diagnostic updates in real time.
          </p>
        </div>
        <Badge variant="safe">Header: X-VibeShield-Ingest-Key</Badge>
      </div>

      {error && <div className="ctrl-banner err">{error}</div>}
      {newToken && (
        <div className="ctrl-banner ok">
          <strong>Ingest token (shown once):</strong> <code style={{ wordBreak: 'break-all' }}>{newToken}</code>
        </div>
      )}

      {isAdmin && (
        <form onSubmit={handleCreate} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input className="ctrl-input" style={{ flex: 1, minWidth: 220 }} value={label} onChange={(e) => setLabel(e.target.value)} required />
          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={13} /> Issue ingest token
          </button>
        </form>
      )}

      <div className="ctrl-table-wrap">
        <table className="ctrl-table">
          <thead><tr><th>Label / Prefix</th><th>Events Ingested</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {tokens.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.label}</strong><div className="ctrl-mono-dim">{t.tokenPrefix}</div></td>
                <td className="ctrl-mono-dim">{t.eventsIngested || 0}</td>
                <td><Badge variant={t.status === 'active' ? 'safe' : 'critical'}>{t.status}</Badge></td>
                <td>
                  {isAdmin && t.status === 'active' ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleRevoke(t.id)} aria-label="Revoke ingest token">
                      <Trash2 size={13} />
                    </button>
                  ) : '—'}
                </td>
              </tr>
            ))}
            {tokens.length === 0 && (
              <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 14 }}>No streaming ingest tokens yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
