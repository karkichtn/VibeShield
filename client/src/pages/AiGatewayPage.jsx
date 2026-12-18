import { Cpu, Save, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../components/Badge';
import { AiProxyPanel } from '../components/runtime/AiProxyPanel';
import { WorkspaceAuthGate } from '../components/WorkspaceAuthGate';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';

export function AiGatewayPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [data, setData] = useState(null);
  const [modelsText, setModelsText] = useState('');
  const [workspaceBudgetDollars, setWorkspaceBudgetDollars] = useState('5.00');
  const [perAppBudgetDollars, setPerAppBudgetDollars] = useState('1.00');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  const loadGateway = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.getAiGateway();
      setData(res);
      setModelsText((res.allowedModels || []).join(', '));
      setWorkspaceBudgetDollars(((res.monthlyBudgetCents ?? 500) / 100).toFixed(2));
      setPerAppBudgetDollars(((res.perAppBudgetCents ?? 100) / 100).toFixed(2));
    } catch (err) {
      setError(err.message);
    }
  }, [user]);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    loadGateway();
  }, [loadGateway]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      const allowedAiModels = modelsText.split(',').map((s) => s.trim()).filter(Boolean);
      await api.updatePolicies({
        allowedAiModels,
        monthlyAiBudgetCents: Math.round(Number(workspaceBudgetDollars) * 100),
        perAppAiBudgetCents: Math.round(Number(perAppBudgetDollars) * 100),
      });
      setFeedback('Saved AI Gateway model allowlist and monthly budget caps.');
      await loadGateway();
    } catch (err) {
      setError(err.message);
    }
  };

  const spendPct =
    data && data.monthlyBudgetCents > 0
      ? Math.min(100, (data.monthlySpendCents / data.monthlyBudgetCents) * 100)
      : 0;

  return (
    <DashboardLayout title="AI Gateway & Budgets" crumb="Governance" health={health}>
      {!user ? (
        <WorkspaceAuthGate
          featureTitle="Central AI Gateway & Spend Budgets"
          featureDesc="Enforce approved Gemini models, per-app and workspace monthly budget caps, and full request audit logging for every AI call."
        />
      ) : (
        <div className="page-stack animate-in">
          <div className="ops-header">
            <div>
              <span className="kicker">Model Routing & Spend Controls</span>
              <h1 className="page-title" style={{ marginTop: 6 }}>AI Gateway & Budgets</h1>
              <p className="page-subtitle">
                Every backend Gemini request passes through allowlist verification, token estimation, and monthly cap enforcement.
              </p>
            </div>
            <Badge variant="safe">
              <ShieldCheck size={11} /> Active: {data?.activeModel || health?.ai?.model || 'gemini'}
            </Badge>
          </div>

          {feedback && <div className="ctrl-banner ok">{feedback}</div>}
          {error && <div className="ctrl-banner err">{error}</div>}

          <div className="policy-grid">
            <div className="policy-tile">
              <span className="ctrl-mono-dim">Monthly Spend (est.)</span>
              <strong className="kpi-row-val">${((data?.monthlySpendCents || 0) / 100).toFixed(2)}</strong>
              <span className="ctrl-mono-dim">of ${((data?.monthlyBudgetCents || 0) / 100).toFixed(2)} cap</span>
            </div>
            <div className="policy-tile">
              <span className="ctrl-mono-dim">Allowed Calls</span>
              <strong className="kpi-row-val" style={{ color: 'var(--emerald)' }}>{data?.allowedCalls ?? 0}</strong>
            </div>
            <div className="policy-tile">
              <span className="ctrl-mono-dim">Blocked Calls</span>
              <strong className="kpi-row-val" style={{ color: 'var(--ember)' }}>{data?.blockedCalls ?? 0}</strong>
            </div>
            <div className="policy-tile">
              <span className="ctrl-mono-dim">Tokens This Month</span>
              <strong className="kpi-row-val">{(data?.totalTokens ?? 0).toLocaleString()}</strong>
            </div>
          </div>

          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 12.5 }}>
              <span>Workspace budget utilization</span>
              <span className="ctrl-mono-dim">{spendPct.toFixed(1)}%</span>
            </div>
            <div className="score-bar-track" style={{ height: 8, marginTop: 0 }}>
              <div
                className="score-bar-fill"
                style={{
                  width: `${spendPct}%`,
                  background: spendPct >= 90 ? 'var(--critical)' : spendPct >= 65 ? 'var(--medium)' : 'var(--emerald)',
                }}
              />
            </div>
          </div>

          {isAdmin && (
            <form onSubmit={handleSave} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Cpu size={15} style={{ color: 'var(--emerald)' }} /> Gateway Policy (Admin)
              </h2>
              <div className="ctrl-form-grid-3">
                <label className="ctrl-field">
                  <span>Allowed models (comma-separated)</span>
                  <input className="ctrl-input" value={modelsText} onChange={(e) => setModelsText(e.target.value)} placeholder="gemini-3.5-flash-lite" />
                </label>
                <label className="ctrl-field">
                  <span>Workspace cap (USD / month)</span>
                  <input type="number" step="0.01" min="0" className="ctrl-input" value={workspaceBudgetDollars} onChange={(e) => setWorkspaceBudgetDollars(e.target.value)} />
                </label>
                <label className="ctrl-field">
                  <span>Per-app cap (USD / month)</span>
                  <input type="number" step="0.01" min="0" className="ctrl-input" value={perAppBudgetDollars} onChange={(e) => setPerAppBudgetDollars(e.target.value)} />
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Save size={13} /> Save gateway policy
                </button>
              </div>
            </form>
          )}

          <div className="panel">
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, marginBottom: 12 }}>
              Recent AI Gateway Calls
            </h2>
            <div className="ctrl-table-wrap">
              <table className="ctrl-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Actor</th>
                    <th>App / Repo</th>
                    <th>Model</th>
                    <th>Tokens / Cost</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.logs || []).map((log) => (
                    <tr key={log.id}>
                      <td>
                        <Badge variant={log.status === 'allowed' ? 'safe' : log.status.startsWith('blocked') ? 'critical' : 'medium'}>
                          {log.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="ctrl-mono-dim">{log.actorEmail}</td>
                      <td>
                        <span style={{ fontSize: 12.5 }}>{log.appName || '—'}</span>
                        {log.reason && <div className="ctrl-mono-dim">{log.reason}</div>}
                      </td>
                      <td><code>{log.model}</code></td>
                      <td className="ctrl-mono-dim">
                        {log.totalTokens} tok · ${(log.estimatedCostCents / 100).toFixed(4)}
                      </td>
                      <td className="ctrl-mono-dim">{new Date(log.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                  {(!data?.logs || data.logs.length === 0) && (
                    <tr>
                      <td colSpan={6} style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 24 }}>
                        No AI Gateway calls logged yet. Run Gemini analysis on a scan to see live telemetry here.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <AiProxyPanel canManage={user.role === 'admin' || user.role === 'reviewer'} />
        </div>
      )}
    </DashboardLayout>
  );
}
