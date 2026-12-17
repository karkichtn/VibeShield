import { ArrowRight, CheckCircle2, Cpu, FileCheck2, KeyRound, Layers, Lock, Radar, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { EmptyState, FeedbackBanner, LoadingState } from '../components/FeedbackStates';
import { ScoreGauge } from '../components/ScoreGauge';
import { ScoreMethodologyCard } from '../components/ScoreMethodologyCard';
import { SceneFallback } from '../components/three/SceneCanvas';
import { VulnerabilityChart } from '../components/VulnerabilityChart';
import { useScanHistory } from '../hooks/useScanHistory';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';
import { DEMO_SCAN_REPORT } from '../services/demoReport';
import { formatShortDate, getScoreColor } from '../utils/formatters';

const CyberGlobeScene = lazy(() => import('../components/three/CyberGlobeScene'));

export function DashboardPage() {
  const navigate = useNavigate();
  const { scans, health, loading, error, reload } = useScanHistory();
  const [hoveredScan, setHoveredScan] = useState(null);
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    api.getGovernanceOverview().then(setOverview).catch(() => {});
  }, [scans.length]);

  const totalScans = scans.length;
  const aggregatedCounts = scans.reduce(
    (acc, s) => ({
      critical: acc.critical + (s.severityCounts?.critical || 0),
      high: acc.high + (s.severityCounts?.high || 0),
      medium: acc.medium + (s.severityCounts?.medium || 0),
      low: acc.low + (s.severityCounts?.low || 0),
    }),
    { critical: 0, high: 0, medium: 0, low: 0 }
  );

  const avgScore =
    totalScans > 0
      ? Math.round(scans.reduce((sum, s) => sum + (Number(s.score) || 0), 0) / totalScans)
      : null;

  const recentScans = scans.slice(0, 6);

  return (
    <DashboardLayout title="Control Plane Overview" crumb="Console" health={health} onScanCreated={reload}>
      <div className="page-stack animate-in">
        <div className="ops-header">
          <div>
            <span className="kicker">Live Portfolio Telemetry</span>
            <h1 className="page-title" style={{ marginTop: 6 }}>Control plane overview</h1>
            <p className="page-subtitle">
              Real-time metrics aggregated strictly from your browser-authorized repository scans.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/policies" className="btn btn-secondary btn-sm">
              <ShieldCheck size={14} />
              Policies & Rules
            </Link>
            <Link to="/scans/demo" className="btn btn-secondary btn-sm">
              <FileCheck2 size={14} />
              Demo report
            </Link>
          </div>
        </div>

        {health && !health.semgrep?.available && (
          <FeedbackBanner
            variant="warn"
            title="Semgrep CLI not detected on backend"
            message="Live repository scanning requires Semgrep CLI on the server PATH (or running via server/Dockerfile). Until then, live scans return HTTP 503."
          />
        )}

        {health && !health.database?.connected && (
          <FeedbackBanner
            variant="warn"
            title="MongoDB connection unavailable"
            message="Start MongoDB locally or configure MONGODB_URI in server/.env to save and query real scan history."
          />
        )}

        {error && <FeedbackBanner variant="error" title="History Load Error" message={error} />}

        {/* Asymmetric 3D Globe Command Hero + Telemetry Rail */}
        <section className="ops-hero-grid">
          <div className="globe-viewport" aria-label="Interactive 3D security network globe">
            <div className="globe-hud-top">
              <span className="badge badge-cyan">
                {totalScans > 0 ? `${totalScans} ACTIVE NODE${totalScans === 1 ? '' : 'S'}` : 'STANDBY // 0 SCANS'}
              </span>
              <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
                DRAG TO ORBIT
              </span>
            </div>

            <Suspense fallback={<SceneFallback label="BOOTING NETWORK GLOBE..." />}>
              <CyberGlobeScene
                scans={scans}
                onHoverScan={setHoveredScan}
                onSelectScan={(scan) => navigate(`/scans/${scan.accessToken}`)}
              />
            </Suspense>

            {hoveredScan && (
              <div className="globe-node-tooltip">
                <div style={{ color: 'var(--cyan)', fontWeight: 700 }}>{hoveredScan.repositoryName}</div>
                <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                  SCORE {hoveredScan.score}/100 // {hoveredScan.severityCounts?.total || 0} FINDINGS
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: 9.5, marginTop: 2 }}>
                  CLICK TO OPEN REPORT
                </div>
              </div>
            )}

            <div className="globe-hud-bottom">
              <span>
                {totalScans > 0
                  ? 'NODES MAPPED FROM AUTHORIZED SCAN HISTORY'
                  : 'NO LIVE SCANS YET — STANDBY GEOMETRY ONLY'}
              </span>
              <span>
                {aggregatedCounts.critical}C / {aggregatedCounts.high}H / {aggregatedCounts.medium}M / {aggregatedCounts.low}L
              </span>
            </div>
          </div>

          <aside className="telemetry-rail" aria-label="Primary security statistics">
            <div className="primary-score-tile">
              <div>
                <div className="meta-label">Avg Security Score</div>
                <div
                  className="tabular"
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 44,
                    fontWeight: 700,
                    lineHeight: 1.05,
                    color: avgScore === null ? 'var(--text-muted)' : getScoreColor(avgScore, 1),
                    marginTop: 4,
                  }}
                >
                  {avgScore === null ? '—' : avgScore}
                </div>
                <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  {avgScore === null ? 'AWAITING FIRST SCAN' : 'OUT OF 100 ESTIMATED'}
                </div>
              </div>
              <ScoreGauge
                score={avgScore ?? 0}
                totalFindings={avgScore === null ? 0 : 1}
                size={96}
              />
            </div>

            <div className="kpi-strip">
              <div className="kpi-row">
                <div>
                  <div className="meta-label">Total Scans</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Saved in this browser</div>
                </div>
                <div className="kpi-row-val tabular" style={{ color: 'var(--cyan)' }}>
                  {totalScans}
                </div>
              </div>
              <div className="kpi-row">
                <div>
                  <div className="meta-label">Critical Vulnerabilities</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>-25 pts impact each</div>
                </div>
                <div className="kpi-row-val tabular" style={{ color: 'var(--critical)' }}>
                  {aggregatedCounts.critical}
                </div>
              </div>
              <div className="kpi-row">
                <div>
                  <div className="meta-label">High-Risk Findings</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>-15 pts impact each</div>
                </div>
                <div className="kpi-row-val tabular" style={{ color: 'var(--high)' }}>
                  {aggregatedCounts.high}
                </div>
              </div>
            </div>
          </aside>
        </section>

        {/* 4-pillar live control plane status & shortcuts */}
        <section className="policy-grid" aria-label="Control plane modules">
          <Link to="/apps" className="policy-tile" style={{ color: 'inherit' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Layers size={15} style={{ color: 'var(--emerald)' }} />
              <Badge variant={(overview?.apps?.pending_review || 0) > 0 ? 'medium' : 'safe'}>
                {overview ? `${overview.apps.total} app${overview.apps.total === 1 ? '' : 's'}` : 'Registry'}
              </Badge>
            </div>
            <strong style={{ fontSize: 13.5, marginTop: 2 }}>Apps & Review Queue</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {overview ? `${overview.apps.pending_review} pending · ${overview.apps.blocked} blocked` : 'Release gate & CI exports'}
            </span>
          </Link>
          <Link to="/shadow-ai" className="policy-tile" style={{ color: 'inherit' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Radar size={15} style={{ color: 'var(--emerald)' }} />
              <Badge variant={(overview?.shadow?.criticalApps || 0) > 0 ? 'critical' : 'safe'}>
                {overview ? `${overview.shadow.discoveredApps} found` : 'Diagnostic'}
              </Badge>
            </div>
            <strong style={{ fontSize: 13.5, marginTop: 2 }}>Shadow AI Discovery</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {overview?.shadow?.isSample ? 'Sample log analyzed' : 'Upload proxy/DNS logs'}
            </span>
          </Link>
          <Link to="/vault" className="policy-tile" style={{ color: 'inherit' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <KeyRound size={15} style={{ color: 'var(--emerald)' }} />
              <Badge variant={overview?.vault?.configured ? 'safe' : 'medium'}>
                {overview ? `${overview.vault.activeSecrets} key${overview.vault.activeSecrets === 1 ? '' : 's'}` : 'AES-256'}
              </Badge>
            </div>
            <strong style={{ fontSize: 13.5, marginTop: 2 }}>Secrets Vault</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Encrypted at rest · key names only</span>
          </Link>
          <Link to="/ai-gateway" className="policy-tile" style={{ color: 'inherit' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Cpu size={15} style={{ color: 'var(--emerald)' }} />
              <Badge variant={health?.ai?.configured ? 'safe' : 'medium'}>
                {overview ? `$${((overview.aiGateway.monthlySpendCents || 0) / 100).toFixed(2)}` : 'Gateway'}
              </Badge>
            </div>
            <strong style={{ fontSize: 13.5, marginTop: 2 }}>AI Gateway & Budgets</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {overview ? `of $${((overview.aiGateway.monthlyBudgetCents || 0) / 100).toFixed(2)} cap · ${overview.aiGateway.blockedCalls} blocked` : (health?.ai?.model || 'gemini-3.5-flash-lite')}
            </span>
          </Link>
        </section>

        <section className="policy-grid" aria-label="Engine guardrails">
          <div className="policy-tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Lock size={15} style={{ color: 'var(--emerald)' }} />
              <Badge variant={health?.database?.connected ? 'safe' : 'medium'}>
                {health?.database?.connected ? 'Active' : 'Offline'}
              </Badge>
            </div>
            <strong style={{ fontSize: 13.5, marginTop: 2 }}>Access Isolation</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>SHA-256 tokens & RBAC sessions</span>
          </div>
          <div className="policy-tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <CheckCircle2 size={15} style={{ color: 'var(--emerald)' }} />
              <Badge variant="safe">Enforced</Badge>
            </div>
            <strong style={{ fontSize: 13.5, marginTop: 2 }}>Secrets Redactor</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Redacted before save & AI call</span>
          </div>
          <div className="policy-tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Terminal size={15} style={{ color: 'var(--emerald)' }} />
              <Badge variant={health?.semgrep?.available ? 'safe' : 'medium'}>
                {health?.semgrep?.available ? `v${health.semgrep.version}` : 'Missing'}
              </Badge>
            </div>
            <strong style={{ fontSize: 13.5, marginTop: 2 }}>Static + OSV Engine</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>14 Semgrep rules + live CVE check</span>
          </div>
          <div className="policy-tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Sparkles size={15} style={{ color: 'var(--emerald)' }} />
              <Badge variant={health?.ai?.configured ? 'safe' : 'medium'}>
                {health?.ai?.configured ? 'Ready' : 'No Key'}
              </Badge>
            </div>
            <strong style={{ fontSize: 13.5, marginTop: 2 }}>Model Allowlist</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{health?.ai?.model || 'gemini-3.5-flash-lite'}</span>
          </div>
        </section>

        {/* Distribution + Demo Sandbox */}
        <div className="dashboard-split">
          <section className="card card-pad">
            <div className="card-header">
              <div>
                <h2 className="card-title">Vulnerability Distribution</h2>
                <p className="card-subtitle">
                  {totalScans > 0
                    ? 'Aggregated static-analysis findings across saved scans'
                    : 'Run a repository scan to populate live telemetry'}
                </p>
              </div>
              {totalScans > 0 && (
                <Badge variant="neutral">
                  {aggregatedCounts.critical +
                    aggregatedCounts.high +
                    aggregatedCounts.medium +
                    aggregatedCounts.low}{' '}
                  TOTAL
                </Badge>
              )}
            </div>
            <VulnerabilityChart counts={aggregatedCounts} height={210} />
          </section>

          <section className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">Interactive Demo Sandbox</h2>
                <p className="card-subtitle">Isolated from real scan statistics</p>
              </div>
              <Badge variant="demo">Demo Data</Badge>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.55 }}>
              Launch the 3D Threat Map console using fictional repository{' '}
              <code className="mono" style={{ color: 'var(--cyan)' }}>
                {DEMO_SCAN_REPORT.repositoryName}
              </code>{' '}
              ({DEMO_SCAN_REPORT.severityCounts.total} sample findings, sample AI briefing, and PDF
              export).
            </p>
            <div className="severity-mini-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <div className="severity-mini sev-critical">
                <span className="meta-label">Sample Score</span>
                <strong className="tabular" style={{ color: 'var(--critical)' }}>
                  {DEMO_SCAN_REPORT.score}/100
                </strong>
              </div>
              <div className="severity-mini sev-high">
                <span className="meta-label">Findings</span>
                <strong className="tabular">{DEMO_SCAN_REPORT.severityCounts.total}</strong>
              </div>
            </div>
            <div style={{ marginTop: 'auto' }}>
              <Link to="/scans/demo" className="btn btn-secondary" style={{ width: '100%' }}>
                Open 3D Demo Console
                <ArrowRight size={14} />
              </Link>
            </div>
          </section>
        </div>

        {/* Recent Scans */}
        <section className="card">
          <div
            className="card-pad"
            style={{
              borderBottom: '1px solid var(--line-dim)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <h2 className="card-title">Recent Repository Scans</h2>
              <p className="card-subtitle">Unlocked exclusively by your browser’s stored access tokens</p>
            </div>
            {scans.length > 0 && (
              <Link to="/history" className="btn btn-ghost btn-sm">
                Full Timeline
                <ArrowRight size={13} />
              </Link>
            )}
          </div>

          {loading ? (
            <LoadingState title="Syncing authorized scan telemetry..." />
          ) : recentScans.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No live scans recorded"
              description="Use Quick Scan to audit a public GitHub repository, or open the labeled Sample Demo Report to explore the 3D Threat Map."
              action={
                <Link to="/scans/demo" className="btn btn-secondary btn-sm">
                  View Sample Demo Report
                </Link>
              }
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Repository</th>
                    <th>Branch</th>
                    <th>Scanned</th>
                    <th>Findings</th>
                    <th>Score</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {recentScans.map((scan) => (
                    <tr key={scan.accessToken}>
                      <td>
                        <Link
                          to={`/scans/${scan.accessToken}`}
                          className="mono"
                          style={{ color: 'var(--text-primary)', fontWeight: 600 }}
                        >
                          {scan.repositoryName}
                        </Link>
                      </td>
                      <td className="mono" style={{ fontSize: 11.5 }}>{scan.defaultBranch}</td>
                      <td className="mono" style={{ fontSize: 11.5 }}>{formatShortDate(scan.scannedAt)}</td>
                      <td className="mono tabular" style={{ fontSize: 12 }}>
                        {scan.severityCounts?.total || 0}{' '}
                        <span style={{ color: 'var(--text-muted)' }}>
                          ({scan.severityCounts?.critical || 0}C / {scan.severityCounts?.high || 0}H)
                        </span>
                      </td>
                      <td>
                        <strong
                          className="tabular mono"
                          style={{ color: getScoreColor(scan.score, scan.severityCounts?.total || 0) }}
                        >
                          {scan.score}/100
                        </strong>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/scans/${scan.accessToken}`} className="btn btn-secondary btn-sm">
                          Inspect
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <ScoreMethodologyCard />
      </div>
    </DashboardLayout>
  );
}
