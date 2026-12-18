import { Activity, CheckCircle2, Plus, RefreshCw, Sparkles, Trash2, Webhook } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../components/Badge';
import { WorkspaceAuthGate } from '../components/WorkspaceAuthGate';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';

export function MonitorsPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [monitors, setMonitors] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [webhooks, setWebhooks] = useState({ webhookConfigured: false, events: [] });
  const [name, setName] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const canManage = user && (user.role === 'admin' || user.role === 'reviewer');
  const isAdmin = user?.role === 'admin';

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [mRes, wRes] = await Promise.all([api.listMonitors(), api.listWebhookEvents()]);
      setMonitors(mRes.monitors || []);
      setIncidents(mRes.incidents || []);
      setWebhooks(wRes || { webhookConfigured: false, events: [] });
    } catch (err) {
      setError(err.message);
    }
  }, [user]);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.createMonitor({ name, targetUrl });
      setName('');
      setTargetUrl('');
      setFeedback('Added live uptime monitor and executed initial health probe.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCheck = async (m) => {
    setBusyId(m.id);
    setError('');
    try {
      const res = await api.checkMonitorNow(m.id);
      setFeedback(`${m.name}: ${res.sample.ok ? 'OK' : 'FAILED'} (HTTP ${res.sample.statusCode || 0}, ${res.sample.latencyMs}ms).`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleTriage = async (inc) => {
    setBusyId(inc.id);
    setError('');
    try {
      await api.triageIncident(inc.id);
      setFeedback(`Generated Gemini root-cause triage for "${inc.monitorName}".`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const handleResolve = async (inc) => {
    try {
      await api.resolveIncident(inc.id);
      setFeedback(`Resolved incident for "${inc.monitorName}".`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteMonitor(id);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <DashboardLayout title="Monitors, Incidents & Webhooks" crumb="Runtime Plane" health={health}>
      {!user ? (
        <WorkspaceAuthGate
          featureTitle="Live Uptime Monitoring & Incident Auto-Triage"
          featureDesc="Probe running apps on schedule, auto-open incidents when checks fail, generate Gemini root-cause analysis, and inspect verified GitHub webhooks."
        />
      ) : (
        <div className="page-stack animate-in">
          <div className="ops-header">
            <div>
              <span className="kicker">Runtime Reliability</span>
              <h1 className="page-title" style={{ marginTop: 6 }}>Monitors, Incidents & Webhooks</h1>
              <p className="page-subtitle">
                SSRF-safe HTTP health polling with auto-incident creation, Gemini root-cause triage, and HMAC-verified GitHub webhooks.
              </p>
            </div>
            <Badge variant="safe">
              <Activity size={11} /> Poller active
            </Badge>
          </div>

          {feedback && <div className="ctrl-banner ok">{feedback}</div>}
          {error && <div className="ctrl-banner err">{error}</div>}

          {canManage && (
            <form onSubmit={handleCreate} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Plus size={15} style={{ color: 'var(--emerald)' }} /> Add uptime monitor
                </h2>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => { setName('VibeShield API Self-Check'); setTargetUrl('http://127.0.0.1:5001/api/health'); }}
                >
                  Use local self-check
                </button>
              </div>
              <div className="ctrl-form-grid-3">
                <label className="ctrl-field">
                  <span>Monitor name</span>
                  <input className="ctrl-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Vendor Portal API" />
                </label>
                <label className="ctrl-field" style={{ gridColumn: 'span 2' }}>
                  <span>Health check URL (HTTPS public or local self-check)</span>
                  <input className="ctrl-input" required value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} placeholder="https://example.com/health" />
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">Add & probe now</button>
              </div>
            </form>
          )}

          <section className="panel">
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, marginBottom: 12 }}>
              Active Monitors ({monitors.length})
            </h2>
            <div className="ctrl-table-wrap">
              <table className="ctrl-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Monitor / URL</th>
                    <th>Latency / HTTP</th>
                    <th>Recent Checks</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {monitors.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <Badge variant={m.status === 'healthy' ? 'safe' : m.status === 'down' ? 'critical' : 'medium'}>
                          {m.status}
                        </Badge>
                      </td>
                      <td>
                        <strong style={{ display: 'block', fontSize: 13 }}>{m.name}</strong>
                        <span className="ctrl-mono-dim">{m.targetUrl}</span>
                      </td>
                      <td className="ctrl-mono-dim">
                        {m.lastLatencyMs || 0}ms · HTTP {m.lastStatusCode || '—'}
                        {m.lastError && <div style={{ color: '#f0a184' }}>{m.lastError}</div>}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 3, alignItems: 'center', flexWrap: 'wrap' }}>
                          {(m.recentChecks || []).slice(0, 12).map((c, idx) => (
                            <span
                              key={idx}
                              title={`${c.ok ? 'OK' : 'FAIL'} ${c.statusCode} ${c.latencyMs}ms`}
                              style={{
                                width: 8,
                                height: 18,
                                borderRadius: 2,
                                background: c.ok ? 'var(--emerald)' : 'var(--critical)',
                                opacity: 0.88,
                              }}
                            />
                          ))}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === m.id} onClick={() => handleCheck(m)}>
                            <RefreshCw size={12} /> Check
                          </button>
                          {isAdmin && (
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDelete(m.id)} aria-label={`Delete ${m.name}`}>
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {monitors.length === 0 && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>No monitors registered yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, marginBottom: 12 }}>
              Incidents & Gemini Root-Cause Triage ({incidents.length})
            </h2>
            <div className="findings-list">
              {incidents.map((inc) => (
                <div key={inc.id} className="ctrl-app-card" style={{ border: '1px solid var(--line-dim)', borderRadius: 'var(--radius-sm)', padding: 14, background: '#080b09' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                      <Badge variant={inc.status === 'resolved' ? 'safe' : 'critical'}>{inc.status}</Badge>
                      <strong style={{ fontSize: 14 }}>{inc.monitorName}</strong>
                      <span className="ctrl-mono-dim">{inc.summary}</span>
                    </div>
                    {canManage && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === inc.id} onClick={() => handleTriage(inc)}>
                          <Sparkles size={12} /> AI Triage
                        </button>
                        {inc.status !== 'resolved' && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => handleResolve(inc)}>
                            <CheckCircle2 size={12} /> Resolve
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {inc.triage?.status === 'completed' && (
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', borderTop: '1px solid var(--line-dim)', paddingTop: 10 }}>
                      <strong style={{ color: 'var(--emerald)' }}>Root cause ({inc.triage.model}):</strong> {inc.triage.rootCause}
                      <div style={{ marginTop: 4 }}><strong>Impact:</strong> {inc.triage.impact}</div>
                      <ul style={{ margin: '6px 0 0 18px' }}>
                        {(inc.triage.remediationSteps || []).map((s, idx) => <li key={idx}>{s}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
              {incidents.length === 0 && (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No incidents opened. Failed monitor checks automatically create incidents here.</div>
              )}
            </div>
          </section>

          <section className="panel">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Webhook size={15} style={{ color: 'var(--emerald)' }} /> GitHub Webhook Deliveries
              </h2>
              <Badge variant={webhooks.webhookConfigured ? 'safe' : 'medium'}>
                {webhooks.webhookConfigured ? 'HMAC secret configured' : 'Set GITHUB_WEBHOOK_SECRET'}
              </Badge>
            </div>
            <p className="ctrl-mono-dim" style={{ marginBottom: 10 }}>
              Endpoint: <code>POST /api/webhooks/github</code> (HMAC-SHA256 via <code>X-Hub-Signature-256</code>)
            </p>
            {webhooks.events?.length > 0 ? (
              <div className="ctrl-table-wrap">
                <table className="ctrl-table">
                  <thead><tr><th>Event</th><th>Repo / Branch</th><th>Verified</th><th>Time</th></tr></thead>
                  <tbody>
                    {webhooks.events.map((e) => (
                      <tr key={e.id}>
                        <td><code>{e.eventType}</code></td>
                        <td className="ctrl-mono-dim">{e.repositoryName || '—'} @ {e.branch || '—'}</td>
                        <td><Badge variant={e.verified ? 'safe' : 'critical'}>{e.verified ? 'verified' : 'rejected'}</Badge></td>
                        <td className="ctrl-mono-dim">{new Date(e.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="ctrl-mono-dim">No webhook deliveries recorded yet.</div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
