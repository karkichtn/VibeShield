import {
  Activity,
  AlertOctagon,
  ArrowRight,
  FileCheck2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { EmptyState, FeedbackBanner, LoadingState } from '../components/FeedbackStates';
import { ScoreMethodologyCard } from '../components/ScoreMethodologyCard';
import { StatCard } from '../components/StatCard';
import { VulnerabilityChart } from '../components/VulnerabilityChart';
import { useScanHistory } from '../hooks/useScanHistory';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { DEMO_SCAN_REPORT } from '../services/demoReport';
import { formatShortDate, getScoreColor } from '../utils/formatters';

export function DashboardPage() {
  const { scans, health, loading, error, reload } = useScanHistory();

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
      : '—';

  const recentScans = scans.slice(0, 6);

  return (
    <DashboardLayout title="Security Dashboard" health={health} onScanCreated={reload}>
      <div className="page-stack animate-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Overview</h1>
            <p className="page-subtitle">
              Track authorized repository audits stored via your browser’s private access tokens.
            </p>
          </div>
          <Link to="/scans/demo" className="btn btn-secondary btn-sm">
            <FileCheck2 size={15} />
            Explore Sample Demo Report
          </Link>
        </div>

        {health && !health.semgrep?.available && (
          <FeedbackBanner
            variant="warn"
            title="Semgrep CLI not detected on backend"
            message="Live repository scanning requires Semgrep CLI on the server PATH (or running via server/Dockerfile). Until then, live scans will return a clear 503 error instead of faking results. You can still inspect the clearly labeled Sample Demo Report."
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

        <div className="stats-grid">
          <StatCard
            label="Total Scans"
            value={totalScans}
            meta={totalScans === 1 ? '1 saved report' : `${totalScans} saved reports`}
            icon={Activity}
            accent="var(--accent-purple)"
          />
          <StatCard
            label="Critical Findings"
            value={aggregatedCounts.critical}
            meta="Across your saved scans"
            icon={AlertOctagon}
            accent="var(--critical)"
          />
          <StatCard
            label="High-Risk Findings"
            value={aggregatedCounts.high}
            meta="Across your saved scans"
            icon={ShieldAlert}
            accent="var(--high)"
          />
          <StatCard
            label="Average Security Score"
            value={avgScore === '—' ? '—' : `${avgScore}`}
            meta={avgScore === '—' ? 'No live scans yet' : 'Out of 100 estimated'}
            icon={ShieldCheck}
            accent={avgScore === '—' ? 'var(--accent-blue)' : getScoreColor(avgScore, 1)}
          />
        </div>

        <div className="dashboard-split">
          <section className="card card-pad">
            <div className="card-header">
              <div>
                <h2 className="card-title">Vulnerability Distribution</h2>
                <p className="card-subtitle">
                  {totalScans > 0
                    ? 'Aggregated static-analysis findings across your saved scans'
                    : 'Run a scan to populate live chart data'}
                </p>
              </div>
              {totalScans > 0 && (
                <Badge variant="neutral">
                  {aggregatedCounts.critical +
                    aggregatedCounts.high +
                    aggregatedCounts.medium +
                    aggregatedCounts.low}{' '}
                  total
                </Badge>
              )}
            </div>
            <VulnerabilityChart counts={aggregatedCounts} height={240} />
          </section>

          <section className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">Sample Demo Sandbox</h2>
                <p className="card-subtitle">Never mixed into your live scan statistics</p>
              </div>
              <Badge variant="demo">Demo Data</Badge>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.55 }}>
              Preview a complete audit report for fictional repo{' '}
              <code className="mono" style={{ color: 'var(--accent-blue)' }}>
                {DEMO_SCAN_REPORT.repositoryName}
              </code>{' '}
              with 6 sample findings, severity filtering, redacted evidence, sample AI guidance, and
              PDF export.
            </p>
            <div className="severity-mini-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <div className="severity-mini">
                <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Sample Score</span>
                <strong className="tabular" style={{ color: 'var(--critical)' }}>
                  {DEMO_SCAN_REPORT.score}/100
                </strong>
              </div>
              <div className="severity-mini">
                <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Sample Findings</span>
                <strong className="tabular">{DEMO_SCAN_REPORT.severityCounts.total}</strong>
              </div>
            </div>
            <div style={{ marginTop: 'auto' }}>
              <Link to="/scans/demo" className="btn btn-secondary" style={{ width: '100%' }}>
                Inspect Sample Report
                <ArrowRight size={15} />
              </Link>
            </div>
          </section>
        </div>

        <section className="card">
          <div className="card-pad" style={{ borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <h2 className="card-title">Recent Scans</h2>
              <p className="card-subtitle">Only reports unlocked by your browser’s stored tokens</p>
            </div>
            {scans.length > 0 && (
              <Link to="/history" className="btn btn-ghost btn-sm">
                View All History
                <ArrowRight size={14} />
              </Link>
            )}
          </div>

          {loading ? (
            <LoadingState title="Loading dashboard telemetry..." />
          ) : recentScans.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No live scans yet"
              description="Click Quick Scan in the top right to audit a public GitHub repository, or explore the clearly labeled Sample Demo Report."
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
                    <th>Date</th>
                    <th>Findings</th>
                    <th>Score</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {recentScans.map((scan) => (
                    <tr key={scan.accessToken}>
                      <td>
                        <div className="mono" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                          {scan.repositoryName}
                        </div>
                      </td>
                      <td className="mono" style={{ fontSize: 12 }}>{scan.defaultBranch}</td>
                      <td>{formatShortDate(scan.scannedAt)}</td>
                      <td>
                        <span className="tabular">
                          {scan.severityCounts?.total || 0}{' '}
                          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                            ({scan.severityCounts?.critical || 0}C / {scan.severityCounts?.high || 0}H)
                          </span>
                        </span>
                      </td>
                      <td>
                        <strong
                          className="tabular"
                          style={{
                            color: getScoreColor(scan.score, scan.severityCounts?.total || 0),
                          }}
                        >
                          {scan.score}/100
                        </strong>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/scans/${scan.accessToken}`} className="btn btn-secondary btn-sm">
                          Report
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
