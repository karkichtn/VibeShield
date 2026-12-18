import { KeyRound, Play, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../Badge';
import { api } from '../../services/api';

export function AiProxyPanel({ canManage }) {
  const [keys, setKeys] = useState([]);
  const [apps, setApps] = useState([]);
  const [vaultKeys, setVaultKeys] = useState([]);
  const [label, setLabel] = useState('');
  const [appId, setAppId] = useState('');
  const [vaultKeyName, setVaultKeyName] = useState('');
  const [newRawKey, setNewRawKey] = useState('');
  const [testKey, setTestKey] = useState('');
  const [testModel, setTestModel] = useState('gemini-3.5-flash-lite');
  const [testPrompt, setTestPrompt] = useState('Reply with one sentence confirming the VibeShield AI Proxy is active.');
  const [testResp, setTestResp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [kRes, aRes, vRes] = await Promise.all([
      api.listAppKeys().catch(() => ({ keys: [] })),
      api.listApps().catch(() => ({ apps: [] })),
      api.listVault().catch(() => ({ secrets: [] })),
    ]);
    setKeys(kRes.keys || []);
    setApps(aRes.apps || []);
    setVaultKeys(vRes.secrets || []);
    if (!appId && aRes.apps?.length > 0) setAppId(aRes.apps[0].id);
  }, [appId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleIssue = async (e) => {
    e.preventDefault();
    setError('');
    setNewRawKey('');
    try {
      const res = await api.createAppKey({ label, appId, vaultKeyName });
      setNewRawKey(res.rawKey);
      setTestKey(res.rawKey);
      setLabel('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRevoke = async (id) => {
    await api.revokeAppKey(id).catch(() => {});
    await load();
  };

  const handleTest = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setTestResp(null);
    try {
      const res = await api.proxyLlmChat(testKey, { model: testModel, prompt: testPrompt });
      setTestResp(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
          <KeyRound size={15} style={{ color: 'var(--emerald)' }} /> Live AI Reverse Proxy & Per-App Keys
        </h2>
        <p className="card-subtitle">
          External apps call <code>POST /api/proxy/llm/chat</code> using <code>vs_app_…</code> keys. Upstream Gemini credentials are injected server-side from Vault (or env) — builders never see raw keys.
        </p>
      </div>

      {error && <div className="ctrl-banner err">{error}</div>}
      {newRawKey && (
        <div className="ctrl-banner ok">
          <strong>Copy once — never shown again:</strong> <code style={{ wordBreak: 'break-all' }}>{newRawKey}</code>
        </div>
      )}

      {canManage && (
        <form onSubmit={handleIssue} className="ctrl-form-grid-4" style={{ alignItems: 'end' }}>
          <label className="ctrl-field">
            <span>Key label</span>
            <input className="ctrl-input" required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="quote-builder-prod" />
          </label>
          <label className="ctrl-field">
            <span>Linked app</span>
            <select className="ctrl-input" required value={appId} onChange={(e) => setAppId(e.target.value)}>
              <option value="">Select app…</option>
              {apps.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.status})</option>)}
            </select>
          </label>
          <label className="ctrl-field">
            <span>Vault key to inject (optional)</span>
            <select className="ctrl-input" value={vaultKeyName} onChange={(e) => setVaultKeyName(e.target.value)}>
              <option value="">Default server GEMINI_API_KEY</option>
              {vaultKeys.map((v) => <option key={v.id} value={v.keyName}>{v.keyName} ({v.maskedPreview})</option>)}
            </select>
          </label>
          <button type="submit" className="btn btn-primary btn-sm" style={{ height: 38 }}>
            <Plus size={13} /> Issue app key
          </button>
        </form>
      )}

      <div className="ctrl-table-wrap">
        <table className="ctrl-table">
          <thead><tr><th>Label / Prefix</th><th>App</th><th>Injected Secret</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {keys.map((k) => (
              <tr key={k.id}>
                <td><strong>{k.label}</strong><div className="ctrl-mono-dim">{k.keyPrefix}</div></td>
                <td className="ctrl-mono-dim">{k.appName}</td>
                <td><code>{k.vaultKeyName || 'server_env'}</code></td>
                <td><Badge variant={k.status === 'active' ? 'safe' : 'critical'}>{k.status}</Badge></td>
                <td>
                  {canManage && k.status === 'active' ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleRevoke(k.id)} aria-label="Revoke key">
                      <Trash2 size={13} />
                    </button>
                  ) : '—'}
                </td>
              </tr>
            ))}
            {keys.length === 0 && (
              <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 16 }}>No app proxy keys issued yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={handleTest} style={{ borderTop: '1px solid var(--line-dim)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <strong style={{ fontSize: 13 }}>Interactive Proxy Test</strong>
        <div className="ctrl-form-grid-3">
          <label className="ctrl-field">
            <span>App key (vs_app_…)</span>
            <input className="ctrl-input" required value={testKey} onChange={(e) => setTestKey(e.target.value)} placeholder="Paste issued vs_app_ key" />
          </label>
          <label className="ctrl-field">
            <span>Model</span>
            <input className="ctrl-input" required value={testModel} onChange={(e) => setTestModel(e.target.value)} />
          </label>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="submit" className="btn btn-secondary btn-sm" disabled={busy} style={{ height: 38 }}>
              <Play size={12} /> {busy ? 'Routing…' : 'Send via proxy'}
            </button>
          </div>
        </div>
        <input className="ctrl-input" value={testPrompt} onChange={(e) => setTestPrompt(e.target.value)} />
        {testResp && (
          <div className="ctrl-banner ok">
            <div><strong>Proxied ({testResp.model} · {testResp.latencyMs}ms · source: {testResp.injectedKeySource})</strong></div>
            <div style={{ marginTop: 4, color: 'var(--text-primary)' }}>{testResp.text}</div>
          </div>
        )}
      </form>
    </section>
  );
}
