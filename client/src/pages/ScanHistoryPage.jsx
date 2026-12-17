import { ArrowRight, FileCheck2, History, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { EmptyState, FeedbackBanner, LoadingState } from '../components/FeedbackStates';
import { useScanHistory } from '../hooks/useScanHistory';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { formatDate, getScoreColor } from '../utils/formatters';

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
    <DashboardLayout title="Scan History" health={health} onScanCreated={reload}>
      <div className="page-stack animate-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Saved Scans</h1>
            <p className="page-subtitle">
              Only reports associated with access tokens saved in this browser are displayed.
            </p>
          </div>
          <Link to="/scans/demo" className="btn btn-secondary btn-sm">
            <FileCheck2 size={15} />
            Sample Demo Report
          </Link>
        </div>

        <FeedbackBanner
          variant="info"
          title="Browser-linked privacy model"
          message="VibeShield never exposes a public listing of all users' scans. Each report is protected by a random 256-bit access token stored locally in your browser and hashed in MongoDB."
        />

        {(error || actionError) && (
          <FeedbackBanner variant="error" message={actionError || error} />
        )}

        <div className="card">
          <div
            className="card-pad"
            style={{
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 14 }}>
              {filtered.length} {filtered.length === 1 ? 'report' : 'reports'}
            </div>
            <div className="search-box">
              <Search size={14} />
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
            <LoadingState title="Fetching authorized scan history..." />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={History}
              title={scans.length === 0 ? 'No saved scans in this browser yet' : 'No matches found'}
              description={
                scans.length === 0
                  ? 'Start a Quick Scan to audit a public GitHub repository, or explore the Sample Demo Report.'
                  : 'Clear the search input to view all saved scans.'
              }
              action={
                scans.length === 0 && (
                  <Link to="/scans/demo" className="btn btn-secondary btn-sm">
                    Open Sample Demo Report
                    <ArrowRight size={14} />
                  </Link>
                )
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
                    <th>Files</th>
                    <th>Severity Breakdown</th>
                    <th>Score</th>
                    <th>AI</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((scan) => (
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
                      <td className="mono" style={{ fontSize: 12 }}>
                        {scan.defaultBranch}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(scan.scannedAt)}</td>
                      <td className="tabular">{scan.filesScanned}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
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
                      <td>
                        <Badge variant={scan.aiStatus === 'completed' ? 'purple' : 'neutral'}>
                          {scan.aiStatus === 'completed'
                            ? 'Ready'
                            : scan.aiStatus === 'no_findings'
                            ? 'N/A'
                            : 'Pending'}
                        </Badge>
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                          <Link
                            to={`/scans/${scan.accessToken}`}
                            className="btn btn-secondary btn-sm"
                          >
                            View
                          </Link>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(scan)}
                            disabled={deletingToken === scan.accessToken}
                            aria-label={`Delete scan for ${scan.repositoryName}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
