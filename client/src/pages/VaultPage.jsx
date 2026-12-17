import { Download, KeyRound, Plus, RotateCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../components/Badge';
import { WorkspaceAuthGate } from '../components/WorkspaceAuthGate';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';

export function VaultPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [secrets, setSecrets] = useState([]);
  const [configured, setConfigured] = useState(true);
  const [keyName, setKeyName] = useState('');
  const [value, setValue] = useState('');
  const [environment, setEnvironment] = useState('production');
  const [description, setDescription] = useState('');
  const [rotatingId, setRotatingId] = useState(null);
  const [rotateValue, setRotateValue] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  const loadVault = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.listVault();
      setSecrets(res.secrets || []);
      setConfigured(Boolean(res.configured));
    } catch (err) {
      setError(err.message);
    }
  }, [user]);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    loadVault();
  }, [loadVault]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.createSecret({ keyName, value, environment, description });
      setKeyName('');
      setValue('');
      setDescription('');
      setFeedback('Secret encrypted with AES-256-GCM and stored. Raw value is never returned to clients.');
      await loadVault();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRotate = async (id, name) => {
    setError('');
    setFeedback('');
    try {
      await api.rotateSecret(id, rotateValue);
      setRotateValue('');
      setRotatingId(null);
      setFeedback(`Rotated ${name} cleanly.`);
      await loadVault();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id, name) => {
    setError('');
    setFeedback('');
    try {
      await api.deleteSecret(id);
      setFeedback(`Deleted ${name} and detached from governed apps.`);
      await loadVault();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      await api.downloadEnvTemplate();
      setFeedback('Downloaded .env.template containing key names only (zero secret values).');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <DashboardLayout title="Secrets Vault" crumb="Control Plane" health={health}>
      {!user ? (
        <WorkspaceAuthGate
          featureTitle="Encrypted Secrets Vault"
          featureDesc="Store API keys encrypted with AES-256-GCM so builders only reference key names. Raw values are never exposed back to the browser."
        />
      ) : (
        <div className="page-stack animate-in">
          <div className="ops-header">
            <div>
              <span className="kicker">AES-256-GCM Encrypted Storage</span>
              <h1 className="page-title" style={{ marginTop: 6 }}>Secrets Vault</h1>
              <p className="page-subtitle">
                Values are encrypted at rest using <code>VAULT_MASTER_KEY</code>. The API returns metadata and masked fingerprints only.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Badge variant={configured ? 'safe' : 'critical'}>
                <ShieldCheck size={11} /> {configured ? 'Vault key ready' : 'Missing master key'}
              </Badge>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadTemplate}>
                <Download size={13} /> Download .env.template
              </button>
            </div>
          </div>

          {feedback && <div className="ctrl-banner ok">{feedback}</div>}
          {error && <div className="ctrl-banner err">{error}</div>}

          {isAdmin && (
            <form onSubmit={handleCreate} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Plus size={15} style={{ color: 'var(--emerald)' }} /> Add encrypted secret
              </h2>
              <div className="ctrl-form-grid-4">
                <label className="ctrl-field">
                  <span>Key name (UPPER_SNAKE_CASE)</span>
                  <input className="ctrl-input" required value={keyName} onChange={(e) => setKeyName(e.target.value.toUpperCase())} placeholder="STRIPE_SECRET_KEY" />
                </label>
                <label className="ctrl-field">
                  <span>Secret value (write-only)</span>
                  <input type="password" className="ctrl-input" required value={value} onChange={(e) => setValue(e.target.value)} placeholder="Never returned after save" />
                </label>
                <label className="ctrl-field">
                  <span>Environment</span>
                  <select className="ctrl-input" value={environment} onChange={(e) => setEnvironment(e.target.value)}>
                    <option value="production">production</option>
                    <option value="staging">staging</option>
                    <option value="development">development</option>
                  </select>
                </label>
                <label className="ctrl-field">
                  <span>Description</span>
                  <input className="ctrl-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Billing webhook signing key" />
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <KeyRound size={13} /> Encrypt & store
                </button>
              </div>
            </form>
          )}

          <div className="panel">
            <div className="ctrl-table-wrap">
              <table className="ctrl-table">
                <thead>
                  <tr>
                    <th>Key Name</th>
                    <th>Masked Fingerprint</th>
                    <th>Environment</th>
                    <th>Added By</th>
                    <th>Last Rotated</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {secrets.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <code style={{ color: 'var(--emerald)', fontSize: 12.5 }}>{s.keyName}</code>
                        {s.description && <div className="ctrl-mono-dim">{s.description}</div>}
                      </td>
                      <td><code>{s.maskedPreview}</code></td>
                      <td><Badge variant={s.environment === 'production' ? 'high' : 'safe'}>{s.environment}</Badge></td>
                      <td className="ctrl-mono-dim">{s.createdBy}</td>
                      <td className="ctrl-mono-dim">{new Date(s.rotatedAt).toLocaleString()}</td>
                      <td>
                        {isAdmin ? (
                          rotatingId === s.id ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <input
                                type="password"
                                className="ctrl-input"
                                style={{ width: 150, padding: '5px 8px' }}
                                placeholder="New value"
                                value={rotateValue}
                                onChange={(e) => setRotateValue(e.target.value)}
                              />
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleRotate(s.id, s.keyName)}>Save</button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setRotatingId(null); setRotateValue(''); }}>Cancel</button>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRotatingId(s.id)}>
                                <RotateCw size={12} /> Rotate
                              </button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDelete(s.id, s.keyName)} aria-label={`Delete ${s.keyName}`}>
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )
                        ) : (
                          <span className="ctrl-mono-dim">Admin only</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {secrets.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 24 }}>
                        No encrypted vault keys stored yet. Add one above or note: direct AWS Secrets Manager sync requires cloud IAM credentials.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
