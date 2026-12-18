import {
  Archive,
  CheckCircle2,
  Download,
  ExternalLink,
  GitPullRequest,
  Lock,
  Plus,
  Rocket,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, SeverityBadge } from '../components/Badge';
import { WorkspaceAuthGate } from '../components/WorkspaceAuthGate';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';

const STATUS_TABS = [
  { id: '', label: 'All Apps' },
  { id: 'pending_review', label: 'Pending Review' },
  { id: 'approved', label: 'Approved' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'archived', label: 'Archived' },
];

export function AppsReviewPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [apps, setApps] = useState([]);
  const [statusTab, setStatusTab] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newApp, setNewApp] = useState({ name: '', repositoryUrl: '', environment: 'staging', visibility: 'private' });
  const [hostedMap, setHostedMap] = useState({});
  const [patchModal, setPatchModal] = useState(null);

  const canReview = user && (user.role === 'admin' || user.role === 'reviewer');
  const isAdmin = user?.role === 'admin';

  const loadApps = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [res, hRes] = await Promise.all([
        api.listApps(statusTab),
        api.listHostedApps().catch(() => ({ bundles: [] })),
      ]);
      setApps(res.apps || []);
      const map = {};
      for (const b of hRes.bundles || []) map[b.appId] = b;
      setHostedMap(map);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user, statusTab]);

  const handleDeploySample = async (app) => {
    setError('');
    setFeedback('');
    try {
      const tpl = await api.getHostedSampleTemplate();
      const slug = `${app.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'portal'}-gate`.slice(0, 48);
      const res = await api.publishHostedApp({
        appId: app.id,
        slug: slug.length < 3 ? `${slug}-app` : slug,
        title: `${app.name} (Gated Portal)`,
        htmlContent: tpl.htmlContent,
        isSample: true,
      });
      setFeedback(`Published gated static app at /live/${res.bundle.slug} (private auth enforced).`);
      await loadApps();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePatchPreview = async (app) => {
    setError('');
    try {
      const res = await api.patchAppPr(app.id, 'preview');
      setPatchModal({ app, plan: res.plan });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOpenGithubPr = async () => {
    if (!patchModal) return;
    setError('');
    try {
      const res = await api.patchAppPr(patchModal.app.id, 'create_pr');
      setFeedback(`Opened GitHub PR #${res.pr.prNumber}: ${res.pr.prUrl}`);
      setPatchModal(null);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  const handleReview = async (app, decision) => {
    setError('');
    setFeedback('');
    try {
      await api.reviewApp(app.id, decision, `${decision} via Review Queue`);
      setFeedback(`Updated "${app.name}" → ${decision}. Audit event logged.`);
      await loadApps();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleArchiveStale = async () => {
    setError('');
    setFeedback('');
    try {
      const res = await api.archiveStaleApps();
      setFeedback(`Archived ${res.archivedCount} stale app(s) inactive > ${res.cutoffDays} days.`);
      await loadApps();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.createApp(newApp);
      setNewApp({ name: '', repositoryUrl: '', environment: 'staging', visibility: 'private' });
      setShowAdd(false);
      setFeedback('Registered governed app inside workspace control plane.');
      await loadApps();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadCi = async (app) => {
    try {
      await api.downloadAppCi(app.id, app.name);
      setFeedback(`Downloaded GitHub Actions gate workflow for ${app.name}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <DashboardLayout title="Apps & Review Queue" crumb="Control Plane" health={health} onScanCreated={loadApps}>
      {!user ? (
        <WorkspaceAuthGate
          featureTitle="App Registry & Pre-Release Review Queue"
          featureDesc="Sign in to review scanned or onboarded AI-built apps, enforce release gates, archive stale apps, and download GitHub Actions CI gate workflows."
        />
      ) : (
        <div className="page-stack animate-in">
          <div className="ops-header">
            <div>
              <span className="kicker">Release Governance</span>
              <h1 className="page-title" style={{ marginTop: 6 }}>App Registry & Review Queue</h1>
              <p className="page-subtitle">
                Every scanned or onboarded app defaults to private and passes workspace policy gates before release.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {isAdmin && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleArchiveStale}>
                  <Archive size={13} />
                  Archive stale
                </button>
              )}
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
                <Plus size={13} />
                Register app
              </button>
            </div>
          </div>

          {feedback && <div className="ctrl-banner ok">{feedback}</div>}
          {error && <div className="ctrl-banner err">{error}</div>}

          <div className="filter-pill-row">
            {STATUS_TABS.map((t) => (
              <button
                key={t.id || 'all'}
                type="button"
                className={`btn btn-sm ${statusTab === t.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStatusTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="panel" style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>Loading governed apps...</div>
          ) : apps.length === 0 ? (
            <div className="panel">
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: 16 }}>No apps in this queue</strong>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, marginTop: 6 }}>
                Run a repository scan via Quick Scan, onboard a discovered app from Shadow AI Diagnostic, or register one manually.
              </p>
            </div>
          ) : (
            <div className="findings-list">
              {apps.map((app) => (
                <article key={app.id} className="panel ctrl-app-card">
                  <div className="ctrl-app-head">
                    <div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 500 }}>{app.name}</h3>
                        <Badge
                          variant={
                            app.status === 'approved'
                              ? 'safe'
                              : app.status === 'blocked'
                                ? 'critical'
                                : app.status === 'archived'
                                  ? 'low'
                                  : 'medium'
                          }
                        >
                          {app.status.replace('_', ' ')}
                        </Badge>
                        <Badge variant={app.visibility === 'private' ? 'safe' : 'high'}>
                          <Lock size={10} /> {app.visibility.replace('_', ' ')}
                        </Badge>
                        <span className="ctrl-mono-dim">{app.environment}</span>
                        <span className="ctrl-mono-dim">via {app.source.replace('_', ' ')}</span>
                      </div>
                      <p className="ctrl-mono-dim" style={{ marginTop: 6 }}>
                        {app.repositoryName || app.repositoryUrl || 'No repository attached'} · Owner: {app.ownerEmail}
                      </p>
                    </div>

                    <div className="ctrl-app-metrics">
                      <div>
                        <span>Score</span>
                        <strong style={{ color: app.latestScore === null ? 'var(--text-muted)' : app.latestScore >= 80 ? 'var(--emerald)' : app.latestScore >= 60 ? 'var(--medium)' : 'var(--critical)' }}>
                          {app.latestScore !== null ? `${app.latestScore}/100` : '—'}
                        </strong>
                      </div>
                      <div>
                        <span>Semgrep</span>
                        <strong>{app.severityCounts?.total ?? 0}</strong>
                      </div>
                      <div>
                        <span>CVEs</span>
                        <strong style={{ color: (app.dependencySummary?.vulnerableCount || 0) > 0 ? 'var(--ember)' : 'inherit' }}>
                          {app.dependencySummary?.vulnerableCount ?? 0}
                        </strong>
                      </div>
                      <div>
                        <span>AI Spend</span>
                        <strong>${(app.monthlyAiSpendCents / 100).toFixed(2)} / ${(app.monthlyAiBudgetCents / 100).toFixed(2)}</strong>
                      </div>
                    </div>
                  </div>

                  {app.policyViolations?.length > 0 && (
                    <div className="ctrl-violations">
                      <ShieldAlert size={14} style={{ flexShrink: 0, color: 'var(--ember)' }} />
                      <div>
                        {app.policyViolations.map((v, idx) => (
                          <div key={idx}>{v}</div>
                        ))}
                      </div>
                    </div>
                  )}

                  {app.dependencySummary?.vulnerabilities?.length > 0 && (
                    <div className="ctrl-cve-strip">
                      {app.dependencySummary.vulnerabilities.slice(0, 3).map((v) => (
                        <div key={v.id} className="ctrl-cve-pill">
                          <SeverityBadge severity={v.severity} />
                          <span>{v.packageName}@{v.installedVersion}</span>
                          <code>{v.upgradeCommand}</code>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="ctrl-app-actions">
                    <span className="ctrl-mono-dim">
                      Target: {app.deploymentTarget}
                      {app.reviewedBy ? ` · Reviewed by ${app.reviewedBy}` : ''}
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {hostedMap[app.id] ? (
                        <Link to={`/live/${hostedMap[app.id].slug}`} className="btn btn-secondary btn-sm">
                          <ExternalLink size={12} /> Open /live/{hostedMap[app.id].slug}
                        </Link>
                      ) : canReview && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDeploySample(app)}>
                          <Rocket size={12} /> Deploy gated app
                        </button>
                      )}
                      {canReview && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handlePatchPreview(app)}>
                          <GitPullRequest size={12} /> Patch PR diff
                        </button>
                      )}
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownloadCi(app)}>
                        <Download size={12} /> CI Gate .yml
                      </button>
                      {canReview && app.status !== 'approved' && (
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handleReview(app, 'approve')}>
                          <CheckCircle2 size={12} /> Approve
                        </button>
                      )}
                      {canReview && app.status !== 'blocked' && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleReview(app, 'block')}>
                          <XCircle size={12} /> Block
                        </button>
                      )}
                      {canReview && app.status !== 'archived' && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleReview(app, 'archive')}>
                          <Archive size={12} /> Archive
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {patchModal && (
            <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setPatchModal(null)}>
              <div className="modal-panel" style={{ maxWidth: 640 }}>
                <div className="card-header">
                  <div>
                    <span className="kicker">Auto-Patch Dependency Plan</span>
                    <h2 className="card-title" style={{ fontSize: 19, marginTop: 4 }}>{patchModal.app.name}</h2>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPatchModal(null)} aria-label="Close modal">
                    <X size={16} />
                  </button>
                </div>
                <pre style={{ margin: '10px 0', background: '#080b09', border: '1px solid var(--line-dim)', borderRadius: 8, padding: 12, fontSize: 11.5, overflowX: 'auto' }}>
                  {patchModal.plan.unifiedDiff}
                </pre>
                {patchModal.plan.commands?.length > 0 && (
                  <div className="ctrl-mono-dim" style={{ marginBottom: 12 }}>
                    CLI upgrade: <code>{patchModal.plan.commands.join(' && ')}</code>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <span className="ctrl-mono-dim">
                    {patchModal.plan.canOpenGithubPr
                      ? 'GITHUB_TOKEN detected — can open PR directly.'
                      : 'Set GITHUB_TOKEN with repo write scope in server/.env to open PR automatically.'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={patchModal.plan.patchableCount === 0}
                    onClick={handleOpenGithubPr}
                  >
                    <GitPullRequest size={13} /> Open GitHub PR
                  </button>
                </div>
              </div>
            </div>
          )}

          {showAdd && (
            <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setShowAdd(false)}>
              <div className="modal-panel">
                <div className="card-header">
                  <div>
                    <span className="kicker">Manual Onboarding</span>
                    <h2 className="card-title" style={{ fontSize: 19, marginTop: 4 }}>Register governed app</h2>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAdd(false)} aria-label="Close modal">
                    <X size={16} />
                  </button>
                </div>
                <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <label className="ctrl-field">
                    <span>Application name</span>
                    <input className="ctrl-input" required value={newApp.name} onChange={(e) => setNewApp({ ...newApp, name: e.target.value })} placeholder="vendor-onboarding-portal" />
                  </label>
                  <label className="ctrl-field">
                    <span>Repository URL (optional)</span>
                    <input className="ctrl-input" value={newApp.repositoryUrl} onChange={(e) => setNewApp({ ...newApp, repositoryUrl: e.target.value })} placeholder="https://github.com/org/repo" />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <label className="ctrl-field">
                      <span>Environment</span>
                      <select className="ctrl-input" value={newApp.environment} onChange={(e) => setNewApp({ ...newApp, environment: e.target.value })}>
                        <option value="development">development</option>
                        <option value="staging">staging</option>
                        <option value="production">production</option>
                      </select>
                    </label>
                    <label className="ctrl-field">
                      <span>Default visibility</span>
                      <select className="ctrl-input" value={newApp.visibility} onChange={(e) => setNewApp({ ...newApp, visibility: e.target.value })}>
                        <option value="private">private</option>
                        <option value="workspace">workspace</option>
                      </select>
                    </label>
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ marginTop: 6 }}>Register app</button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
