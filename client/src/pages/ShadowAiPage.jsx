import { AlertTriangle, CheckCircle2, Radar, Upload } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, SeverityBadge } from '../components/Badge';
import { ShadowIngestPanel } from '../components/runtime/ShadowIngestPanel';
import { WorkspaceAuthGate } from '../components/WorkspaceAuthGate';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';

export function ShadowAiPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [label, setLabel] = useState('Corporate proxy export');
  const [logs, setLogs] = useState('');
  const [isSample, setIsSample] = useState(false);
  const [diagnostics, setDiagnostics] = useState([]);
  const [active, setActive] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const canOnboard = user && (user.role === 'admin' || user.role === 'reviewer');

  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.listShadowDiagnostics();
      const list = res.diagnostics || [];
      setDiagnostics(list);
      if (list.length > 0 && !active) setActive(list[0]);
    } catch (err) {
      setError(err.message);
    }
  }, [user, active]);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleLoadSample = async () => {
    setError('');
    try {
      const res = await api.getShadowSample();
      setLabel(res.label);
      setLogs(res.content);
      setIsSample(true);
      setFeedback('Loaded clearly labeled fictional proxy export. Click "Run diagnostic" to analyze.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setLabel(file.name);
    setLogs(text.slice(0, 220_000));
    setIsSample(false);
    setFeedback(`Loaded ${file.name} (${Math.round(file.size / 1024)} KB). Click "Run diagnostic".`);
  };

  const handleRun = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await api.runShadowDiagnostic({ label, logs, isSample });
      setActive(res.diagnostic);
      setDiagnostics((prev) => [res.diagnostic, ...prev]);
      setFeedback(`Diagnostic complete: discovered ${res.diagnostic.summary.totalApps} AI/cloud app(s).`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleOnboard = async (diagId, domain) => {
    setError('');
    setFeedback('');
    try {
      const res = await api.onboardShadowApp(diagId, domain);
      setFeedback(`Onboarded ${domain} into App Review Queue as "${res.app.name}".`);
      setActive((prev) =>
        prev
          ? {
              ...prev,
              discoveredApps: prev.discoveredApps.map((a) =>
                a.domain === domain ? { ...a, onboardedAppId: res.app.id } : a
              ),
            }
          : prev
      );
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <DashboardLayout title="Shadow AI Diagnostic" crumb="Discovery" health={health}>
      {!user ? (
        <WorkspaceAuthGate
          featureTitle="Shadow AI App Discovery Diagnostic"
          featureDesc="Sign in to analyze exported CSV, JSON, or DNS/proxy logs locally — zero external crawling — to map unmanaged AI apps, public tunnels, and external databases."
        />
      ) : (
        <div className="page-stack animate-in">
          <div className="ops-header">
            <div>
              <span className="kicker">Network Log Analyzer</span>
              <h1 className="page-title" style={{ marginTop: 6 }}>Shadow AI Discovery Diagnostic</h1>
              <p className="page-subtitle">
                Parse exported proxy/DNS logs inside your perimeter to detect Replit, Lovable, Bolt, ngrok, Supabase, Vercel previews, and direct LLM APIs.
              </p>
            </div>
            <Badge variant="safe">Zero outbound crawling · Logs stay local</Badge>
          </div>

          {feedback && <div className="ctrl-banner ok">{feedback}</div>}
          {error && <div className="ctrl-banner err">{error}</div>}

          <form onSubmit={handleRun} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <label className="ctrl-field" style={{ flex: 1, minWidth: 240 }}>
                <span>Diagnostic label</span>
                <input className="ctrl-input" value={label} onChange={(e) => setLabel(e.target.value)} required />
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleLoadSample}>
                  Load sample log (fictional)
                </button>
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={13} /> Upload CSV / JSON / Log
                  <input type="file" accept=".csv,.json,.txt,.log" onChange={handleFileUpload} hidden />
                </label>
              </div>
            </div>

            <label className="ctrl-field">
              <span>Exported proxy, DNS, or browser URL logs (CSV, JSON, or newline-delimited — max 220 KB)</span>
              <textarea
                className="ctrl-textarea"
                rows={7}
                value={logs}
                onChange={(e) => { setLogs(e.target.value); setIsSample(false); }}
                placeholder={'user,timestamp,url\neng@company.com,2026-12-18T10:00:00Z,https://internal-helper.replit.app'}
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                <Radar size={15} />
                {busy ? 'Analyzing logs...' : 'Run Shadow AI diagnostic'}
              </button>
            </div>
          </form>

          {active && (
            <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 500 }}>{active.label}</h2>
                    {active.isSample && <Badge variant="medium">SAMPLE / FICTIONAL LOG</Badge>}
                  </div>
                  <p className="ctrl-mono-dim" style={{ marginTop: 4 }}>
                    {active.totalLinesParsed} lines parsed · {active.uniqueUsers} unique user(s) · format: {active.sourceFormat}
                  </p>
                </div>
                {diagnostics.length > 1 && (
                  <select
                    className="ctrl-input"
                    style={{ width: 'auto', minWidth: 220 }}
                    value={active.id}
                    onChange={(e) => setActive(diagnostics.find((d) => d.id === e.target.value) || active)}
                  >
                    {diagnostics.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label} ({d.summary?.totalApps ?? 0} apps)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="policy-grid">
                <div className="policy-tile">
                  <span className="ctrl-mono-dim">Shadow Apps Found</span>
                  <strong className="kpi-row-val">{active.summary?.totalApps ?? 0}</strong>
                </div>
                <div className="policy-tile">
                  <span className="ctrl-mono-dim">Critical Risk</span>
                  <strong className="kpi-row-val" style={{ color: 'var(--critical)' }}>{active.summary?.criticalCount ?? 0}</strong>
                </div>
                <div className="policy-tile">
                  <span className="ctrl-mono-dim">High Risk</span>
                  <strong className="kpi-row-val" style={{ color: 'var(--ember)' }}>{active.summary?.highCount ?? 0}</strong>
                </div>
                <div className="policy-tile">
                  <span className="ctrl-mono-dim">Public Exposure</span>
                  <strong className="kpi-row-val" style={{ color: 'var(--medium)' }}>{active.summary?.publicRiskCount ?? 0}</strong>
                </div>
              </div>

              <div className="ctrl-table-wrap">
                <table className="ctrl-table">
                  <thead>
                    <tr>
                      <th>Risk</th>
                      <th>Domain / Platform</th>
                      <th>Category</th>
                      <th>Hits / Users</th>
                      <th>Recommendation</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(active.discoveredApps || []).map((app) => (
                      <tr key={app.domain}>
                        <td><SeverityBadge severity={app.riskLevel} /></td>
                        <td>
                          <strong style={{ display: 'block', fontSize: 13 }}>{app.domain}</strong>
                          <span className="ctrl-mono-dim">{app.platform}{app.publicExposure ? ' · PUBLIC' : ''}</span>
                        </td>
                        <td className="ctrl-mono-dim">{app.category}</td>
                        <td>
                          <span>{app.requestCount} hits</span>
                          <div className="ctrl-mono-dim">{(app.users || []).join(', ') || 'unknown'}</div>
                        </td>
                        <td style={{ fontSize: 12.5, color: 'var(--text-secondary)', maxWidth: 280 }}>{app.recommendation}</td>
                        <td>
                          {app.onboardedAppId ? (
                            <Badge variant="safe"><CheckCircle2 size={10} /> In Queue</Badge>
                          ) : canOnboard ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleOnboard(active.id, app.domain)}
                            >
                              Onboard
                            </button>
                          ) : (
                            <span className="ctrl-mono-dim">Reviewer+</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {(!active.discoveredApps || active.discoveredApps.length === 0) && (
                      <tr>
                        <td colSpan={6} style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 24 }}>
                          <AlertTriangle size={14} style={{ marginRight: 6 }} />
                          No matching shadow AI or external hosting domains found in the provided log lines.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <ShadowIngestPanel isAdmin={user?.role === 'admin'} />
        </div>
      )}
    </DashboardLayout>
  );
}
