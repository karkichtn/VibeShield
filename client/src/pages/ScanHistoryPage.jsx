import { ArrowRight, FileCheck2, GitBranch, History, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { EmptyState, FeedbackBanner, LoadingState } from '../components/FeedbackStates';
import { useScanHistory } from '../hooks/useScanHistory';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { formatDate, getScoreColor } from '../utils/formatters';

function getWorstColor(scan) {
  if ((scan.severityCounts?.critical || 0) > 0) return '#ff3355';
  if ((scan.severityCounts?.high || 0) > 0) return '#ff7a29';
  if ((scan.severityCounts?.medium || 0) > 0) return '#eab308';
  if ((scan.severityCounts?.low || 0) > 0) return '#38bdf8';
  return '#10b981';
}

export function ScanHistoryPage() {
  const { scans, health, loading, error, reload, deleteScan } = useScanHistory();
  const [query, setQuery] = useState('');
  const [deletingToken, setDeletingToken] = useState(null);
  const [actionError, setActionError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return scans;
    return scans.filter(
      (s) =>
        s.repositoryName.toLowerCase().includes(q) ||
        String(s.defaultBranch || '').toLowerCase().includes(q)
    );
  }, [scans, query]);

  async function handleDelete(scan) {
    const ok = window.confirm(`Delete saved report for ${scan.repositoryName}?`);
    if (!ok) return;

    setActionError('');
    setDeletingToken(scan.accessToken);
    try {
      await deleteScan(scan.accessToken);
    } catch (err) {
      setActionError(err?.message || 'Failed to delete scan report.');
    } finally {
      setDeletingToken(null);
    }
  }

  return (
    <DashboardLayout title="Audit Timeline" crumb="HISTORY // 02" health={health} onScanCreated={reload}>
      <div className="page-stack animate-in">
        <div className="ops-header">
          <div>
            <span className="kicker">Chronological Ledger</span>
            <h1 className="page-title" style={{ marginTop: 6 }}>Scan History Timeline</h1>
            <p className="page-subtitle">
              Only reports unlocked by access tokens saved in this browser appear below.
            </p>
          </div>
          <Link to="/scans/demo" className="btn btn-secondary btn-sm">
            <FileCheck2 size={14} />
            Sample Demo Report
          </Link>
        </div>

        <FeedbackBanner
          variant="info"
          title="Browser-linked privacy model"
          message="VibeShield never exposes a public listing of all users' scans. Each report is protected by a random 256-bit access token stored locally and SHA-256 hashed in MongoDB."
        />

        {(error || actionError) && (
          <FeedbackBanner variant="error" message={actionError || error} />
        )}

        <div className="filter-bar">
          <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
            {filtered.length} {filtered.length === 1 ? 'RECORD' : 'RECORDS'} INDEXED
          </div>
          <div className="search-box">
            <Search size={13} />
            <input
              type="search"
              className="search-input"
              placeholder="Search repository or branch..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search scan history"
            />
          </div>
        </div>

        {loading ? (
          <div className="card">
            <LoadingState title="Decrypting authorized timeline..." />
          </div>
        ) : filtered.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={History}
              title={scans.length === 0 ? 'No saved scans in this browser yet' : 'No matching records'}
              description={
                scans.length === 0
                  ? 'Launch a Quick Scan to audit a public GitHub repository, or inspect the clearly labeled Sample Demo Report.'
                  : 'Clear the search filter to display all saved scans.'
              }
              action={
                scans.length === 0 && (
                  <Link to="/scans/demo" className="btn btn-secondary btn-sm">
                    Open 3D Demo Report
                    <ArrowRight size={13} />
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className="timeline" role="list" aria-label="Saved scans timeline">
            {filtered.map((scan) => {
              const nodeColor = getWorstColor(scan);
              const scoreColor = getScoreColor(scan.score, scan.severityCounts?.total || 0);
              return (
                <div key={scan.accessToken} className="timeline-item" role="listitem">
                  <span
                    className="timeline-node"
                    style={{ background: nodeColor, color: nodeColor }}
                    aria-hidden="true"
                  />
                  <div className="timeline-card">
                    <div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                        <Link
                          to={`/scans/${scan.accessToken}`}
                          className="mono"
                          style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600 }}
                        >
                          {scan.repositoryName}
                        </Link>
                        <Badge variant={scan.aiStatus === 'completed' ? 'cyan' : 'neutral'}>
                          {scan.aiStatus === 'completed'
                            ? 'AI Ready'
                            : scan.aiStatus === 'no_findings'
                            ? 'No Matches'
                            : 'AI Pending'}
                        </Badge>
                      </div>
                      <div
                        className="mono"
                        style={{
                          marginTop: 5,
                          fontSize: 11,
                          color: 'var(--text-muted)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: 12,
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <GitBranch size={11} style={{ color: 'var(--cyan)' }} />
                          {scan.defaultBranch}
                        </span>
                        <span>{formatDate(scan.scannedAt)}</span>
                        <span>{scan.filesScanned} FILES</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {(scan.severityCounts?.critical || 0) > 0 && (
                        <Badge variant="critical">{scan.severityCounts.critical}C</Badge>
                      )}
                      {(scan.severityCounts?.high || 0) > 0 && (
                        <Badge variant="high">{scan.severityCounts.high}H</Badge>
                      )}
                      {(scan.severityCounts?.medium || 0) > 0 && (
                        <Badge variant="medium">{scan.severityCounts.medium}M</Badge>
                      )}
                      {(scan.severityCounts?.low || 0) > 0 && (
                        <Badge variant="low">{scan.severityCounts.low}L</Badge>
                      )}
                      {(scan.severityCounts?.total || 0) === 0 && (
                        <Badge variant="safe">0 Matches</Badge>
                      )}
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <span className="meta-label">Score</span>
                        <strong className="mono tabular" style={{ color: scoreColor, fontSize: 14 }}>
                          {scan.score}/100
                        </strong>
                      </div>
                      <div className="score-bar-track">
                        <div
                          className="score-bar-fill"
                          style={{ width: `${scan.score}%`, background: scoreColor }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                      <Link to={`/scans/${scan.accessToken}`} className="btn btn-secondary btn-sm">
                        Open
                      </Link>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(scan)}
                        disabled={deletingToken === scan.accessToken}
                        aria-label={`Delete scan for ${scan.repositoryName}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
