import {
  ArrowLeft,
  Download,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  List,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { EmptyState, FeedbackBanner, LoadingState } from '../components/FeedbackStates';
import { FindingCard } from '../components/FindingCard';
import { ScoreGauge } from '../components/ScoreGauge';
import { ScoreMethodologyCard } from '../components/ScoreMethodologyCard';
import { VulnerabilityChart } from '../components/VulnerabilityChart';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';
import { DEMO_REPORT_ID, DEMO_SCAN_REPORT } from '../services/demoReport';
import { exportScanReportPdf } from '../services/pdfExport';
import { removeStoredToken, saveStoredToken } from '../services/tokenStorage';
import { formatBytes, formatDate, getScoreColor } from '../utils/formatters';

const SEVERITIES = ['all', 'critical', 'high', 'medium', 'low'];

export function ScanResultsPage() {
  const { accessToken } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isDemo = accessToken === DEMO_REPORT_ID;

  const [health, setHealth] = useState(null);
  const [scan, setScan] = useState(() =>
    isDemo ? DEMO_SCAN_REPORT : location.state?.scan || null
  );
  const [loading, setLoading] = useState(!isDemo && !location.state?.scan);
  const [loadError, setLoadError] = useState('');

  const [severityFilter, setSeverityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('cards');
  const [expandedId, setExpandedId] = useState(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    let active = true;

    if (isDemo) {
      setScan(DEMO_SCAN_REPORT);
      setLoading(false);
      setLoadError('');
      setExpandedId(DEMO_SCAN_REPORT.findings[0]?.id || null);
      return;
    }

    if (location.state?.scan) {
      setScan(location.state.scan);
      setExpandedId(location.state.scan.findings?.[0]?.id || null);
      saveStoredToken(accessToken);
      setLoading(false);
      setLoadError('');
      return;
    }

    setLoading(true);
    setLoadError('');
    api
      .getScan(accessToken)
      .then((res) => {
        if (!active) return;
        setScan(res.scan);
        setExpandedId(res.scan?.findings?.[0]?.id || null);
        saveStoredToken(accessToken);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || 'Unable to load this scan report.');
        setScan(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken, isDemo, location.state]);

  const aiMap = useMemo(() => {
    const map = new Map();
    const list = scan?.aiAnalysis?.findingAnalyses || [];
    for (const item of list) {
      map.set(item.findingId, item);
    }
    return map;
  }, [scan]);

  const filteredFindings = useMemo(() => {
    const list = scan?.findings || [];
    const query = searchQuery.trim().toLowerCase();

    return list.filter((item) => {
      if (severityFilter !== 'all' && item.severity !== severityFilter) {
        return false;
      }
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.filePath.toLowerCase().includes(query) ||
        item.ruleId.toLowerCase().includes(query) ||
        String(item.category || '').toLowerCase().includes(query)
      );
    });
  }, [scan, severityFilter, searchQuery]);

  async function handleGenerateAi(force = false) {
    if (isDemo || !scan) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await api.analyzeScan(accessToken, force);
      setScan((prev) => ({ ...prev, aiAnalysis: res.aiAnalysis }));
    } catch (err) {
      setAiError(
        err?.message || 'Gemini AI analysis could not be completed. Scanner guidance remains shown below.'
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function handleDelete() {
    if (isDemo) return;
    const confirmed = window.confirm(
      `Delete saved report for ${scan?.repositoryName || 'this repository'}? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      await api.deleteScan(accessToken);
      removeStoredToken(accessToken);
      navigate('/history');
    } catch (err) {
      setAiError(err?.message || 'Failed to delete scan report.');
      setDeleting(false);
    }
  }

  const pageTitle = isDemo
    ? 'Sample Demo Report'
    : scan?.repositoryName || 'Scan Results';

  return (
    <DashboardLayout title={pageTitle} health={health}>
      <div className="page-stack animate-in">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Link to={isDemo ? '/dashboard' : '/history'} className="btn btn-ghost btn-sm">
            <ArrowLeft size={15} />
            {isDemo ? 'Back to Dashboard' : 'Back to Scan History'}
          </Link>

          {scan && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => exportScanReportPdf(scan)}
              >
                <Download size={15} />
                Export PDF
              </button>
              {!isDemo && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  <Trash2 size={15} />
                  {deleting ? 'Deleting...' : 'Delete Scan'}
                </button>
              )}
            </div>
          )}
        </div>

        {isDemo && (
          <FeedbackBanner
            variant="warn"
            title="SAMPLE REPORT — DEMO DATA"
            message="This fictional report for acme-demo/vibe-notes-sample lets you explore VibeShield’s findings triage, sample AI remediation cards, charts, and PDF export. It is not a real repository scan."
          />
        )}

        {loading && (
          <div className="card">
            <LoadingState
              title="Loading security report..."
              description="Retrieving sanitized findings using your access token."
            />
          </div>
        )}

        {!loading && loadError && (
          <FeedbackBanner
            variant="error"
            title="Report unavailable"
            message={loadError}
            action={
              <Link to="/dashboard" className="btn btn-secondary btn-sm">
                Dashboard
              </Link>
            }
          />
        )}

        {!loading && scan && (
          <>
            {/* Overview Hero Card */}
            <section className="card card-pad-lg">
              <div className="results-hero">
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <ScoreGauge
                    score={scan.score}
                    totalFindings={scan.severityCounts?.total || 0}
                    size={172}
                  />
                  <span
                    className={`badge ${
                      (scan.severityCounts?.total || 0) === 0
                        ? 'badge-safe'
                        : scan.score >= 90
                        ? 'badge-safe'
                        : scan.score >= 70
                        ? 'badge-low'
                        : scan.score >= 40
                        ? 'badge-medium'
                        : 'badge-critical'
                    }`}
                  >
                    {scan.scoreLabel}
                  </span>
                </div>

                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                    <h1 className="page-title mono" style={{ fontSize: 22 }}>
                      {scan.repositoryName}
                    </h1>
                    {isDemo && <Badge variant="demo">Demo</Badge>}
                    {scan.truncated && <Badge variant="medium">MVP Limit Applied</Badge>}
                  </div>

                  <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, fontSize: 13, color: 'var(--text-secondary)' }}>
                    {isDemo ? (
                      <span className="mono" style={{ color: 'var(--text-muted)' }}>
                        {scan.repositoryUrl} (fictional)
                      </span>
                    ) : (
                      <a
                        href={scan.repositoryUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: 'var(--accent-blue)', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                      >
                        {scan.repositoryUrl} <ExternalLink size={13} />
                      </a>
                    )}
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <GitBranch size={14} style={{ color: 'var(--accent-purple)' }} />
                      <span className="mono">{scan.defaultBranch}</span>
                    </span>
                  </div>

                  <div className="results-meta-grid">
                    <div className="meta-tile">
                      <div className="meta-tile-label">Scan Date</div>
                      <div className="meta-tile-value" style={{ fontSize: 13.5 }}>
                        {formatDate(scan.scannedAt)}
                      </div>
                    </div>
                    <div className="meta-tile">
                      <div className="meta-tile-label">Files Scanned</div>
                      <div className="meta-tile-value tabular">{scan.filesScanned}</div>
                    </div>
                    <div className="meta-tile">
                      <div className="meta-tile-label">Content Size</div>
                      <div className="meta-tile-value tabular">
                        {formatBytes(scan.totalBytesScanned || 0)}
                      </div>
                    </div>
                    <div className="meta-tile">
                      <div className="meta-tile-label">Rule Matches</div>
                      <div
                        className="meta-tile-value tabular"
                        style={{ color: getScoreColor(scan.score, scan.severityCounts?.total || 0) }}
                      >
                        {scan.severityCounts?.total || 0}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Severity Distribution Row */}
            <div className="severity-mini-grid">
              <div className="severity-mini">
                <div>
                  <span className="badge badge-critical">Critical</span>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>-25 pts each</div>
                </div>
                <strong className="tabular" style={{ fontSize: 28, color: 'var(--critical)' }}>
                  {scan.severityCounts?.critical || 0}
                </strong>
              </div>
              <div className="severity-mini">
                <div>
                  <span className="badge badge-high">High</span>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>-15 pts each</div>
                </div>
                <strong className="tabular" style={{ fontSize: 28, color: 'var(--high)' }}>
                  {scan.severityCounts?.high || 0}
                </strong>
              </div>
              <div className="severity-mini">
                <div>
                  <span className="badge badge-medium">Medium</span>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>-8 pts each</div>
                </div>
                <strong className="tabular" style={{ fontSize: 28, color: 'var(--medium)' }}>
                  {scan.severityCounts?.medium || 0}
                </strong>
              </div>
              <div className="severity-mini">
                <div>
                  <span className="badge badge-low">Low</span>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>-3 pts each</div>
                </div>
                <strong className="tabular" style={{ fontSize: 28, color: 'var(--low)' }}>
                  {scan.severityCounts?.low || 0}
                </strong>
              </div>
            </div>

            {/* AI Analysis + Chart Split */}
            <div className="dashboard-split">
              <section className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Sparkles size={16} style={{ color: 'var(--accent-purple)' }} />
                      {isDemo ? 'Sample AI Security Briefing' : 'Gemini AI Security Briefing'}
                    </h2>
                    <p className="card-subtitle">
                      Explains only verified Semgrep findings using redacted excerpts
                    </p>
                  </div>

                  {!isDemo && (scan.findings?.length || 0) > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleGenerateAi(scan.aiAnalysis?.status === 'completed')}
                      disabled={aiLoading}
                    >
                      {aiLoading ? (
                        <>
                          <Loader2 size={14} className="spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Sparkles size={14} />
                          {scan.aiAnalysis?.status === 'completed' ? 'Regenerate' : 'Analyze with Gemini'}
                        </>
                      )}
                    </button>
                  )}
                </div>

                {aiError && (
                  <FeedbackBanner variant="warn" title="AI Analysis Fallback" message={aiError} />
                )}

                {scan.aiAnalysis?.status === 'completed' ? (
                  <>
                    <div style={{ fontSize: 13.5, color: 'var(--text-primary)', lineHeight: 1.6 }}>
                      {scan.aiAnalysis.executiveSummary}
                    </div>
                    {scan.aiAnalysis.topPriorities?.length > 0 && (
                      <div>
                        <div className="finding-section-label">Top Remediation Priorities</div>
                        <ol className="remediation-list">
                          {scan.aiAnalysis.topPriorities.map((p, idx) => (
                            <li key={idx}>{p}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                      {scan.aiAnalysis.overallRiskAssessment}
                      {scan.aiAnalysis.model && (
                        <div className="mono" style={{ marginTop: 4 }}>
                          Model: {scan.aiAnalysis.model}
                        </div>
                      )}
                    </div>
                  </>
                ) : scan.aiAnalysis?.status === 'no_findings' ? (
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.6 }}>
                    Zero rule matches were returned by Semgrep across the scanned files. No AI finding
                    analysis was needed — continue verifying dependencies, auth logic, and runtime
                    configuration separately.
                  </p>
                ) : (
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.6 }}>
                    Click <strong>Analyze with Gemini</strong> to generate plain-English explanations,
                    impact summaries, remediation steps, and safe code examples for these{' '}
                    {scan.findings?.length || 0} findings. Only redacted excerpts are sent to the
                    backend Gemini service.
                  </p>
                )}
              </section>

              <section className="card card-pad">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Findings Breakdown</h2>
                    <p className="card-subtitle">Distribution across severity tiers</p>
                  </div>
                </div>
                <VulnerabilityChart counts={scan.severityCounts} variant="donut" height={220} />
              </section>
            </div>

            {/* Findings Filters + List */}
            <section className="page-stack" style={{ gap: 14 }}>
              <div className="filter-bar">
                <div className="chip-group" role="tablist" aria-label="Filter findings by severity">
                  {SEVERITIES.map((sev) => {
                    const count =
                      sev === 'all'
                        ? scan.severityCounts?.total || 0
                        : scan.severityCounts?.[sev] || 0;
                    return (
                      <button
                        key={sev}
                        type="button"
                        role="tab"
                        aria-selected={severityFilter === sev}
                        className={`chip ${severityFilter === sev ? 'active' : ''}`}
                        onClick={() => setSeverityFilter(sev)}
                      >
                        {sev.charAt(0).toUpperCase() + sev.slice(1)}
                        <span className="tabular" style={{ opacity: 0.72 }}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div className="chip-group" role="group" aria-label="Findings view mode">
                    <button
                      type="button"
                      className={`chip ${viewMode === 'cards' ? 'active' : ''}`}
                      onClick={() => setViewMode('cards')}
                      aria-pressed={viewMode === 'cards'}
                    >
                      <LayoutGrid size={13} />
                      Cards
                    </button>
                    <button
                      type="button"
                      className={`chip ${viewMode === 'table' ? 'active' : ''}`}
                      onClick={() => setViewMode('table')}
                      aria-pressed={viewMode === 'table'}
                    >
                      <List size={13} />
                      Table
                    </button>
                  </div>

                  <div className="search-box">
                    <Search size={14} />
                    <input
                      type="search"
                      className="search-input"
                      placeholder="Filter by file, rule, or title..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Filter findings"
                    />
                  </div>
                </div>
              </div>

              {(scan.findings?.length || 0) === 0 ? (
                <div className="card">
                  <EmptyState
                    icon={ShieldCheck}
                    title="No static-analysis rule matches"
                    description="VibeShield’s Semgrep rules did not trigger on the scanned files. Remember: zero matches does not mean the repository is completely secure — perform dependency audits, manual code review, and runtime testing."
                  />
                </div>
              ) : filteredFindings.length === 0 ? (
                <div className="card">
                  <EmptyState
                    icon={Search}
                    title="No findings match your filters"
                    description="Try clearing your search term or selecting All severities."
                    action={
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setSeverityFilter('all');
                          setSearchQuery('');
                        }}
                      >
                        Reset Filters
                      </button>
                    }
                  />
                </div>
              ) : viewMode === 'table' ? (
                <div className="card">
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Severity</th>
                          <th>Vulnerability</th>
                          <th>Location</th>
                          <th>Rule ID</th>
                          <th>AI</th>
                          <th style={{ textAlign: 'right' }}>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredFindings.map((finding) => (
                          <tr key={finding.id}>
                            <td>
                              <span className={`badge badge-${finding.severity}`}>
                                {finding.severity}
                              </span>
                            </td>
                            <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                              {finding.title}
                            </td>
                            <td className="mono" style={{ fontSize: 12, color: 'var(--accent-blue)' }}>
                              {finding.filePath}:{finding.line}
                            </td>
                            <td className="mono" style={{ fontSize: 11.5 }}>
                              {finding.ruleId}
                            </td>
                            <td>
                              <Badge variant={aiMap.has(finding.id) ? 'purple' : 'neutral'}>
                                {aiMap.has(finding.id) ? (isDemo ? 'Sample' : 'Ready') : '—'}
                              </Badge>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  setExpandedId(finding.id);
                                  setViewMode('cards');
                                }}
                              >
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="findings-list">
                  {filteredFindings.map((finding) => (
                    <FindingCard
                      key={finding.id}
                      finding={finding}
                      aiExplanation={aiMap.get(finding.id)}
                      expanded={expandedId === finding.id}
                      onToggle={() =>
                        setExpandedId((prev) => (prev === finding.id ? null : finding.id))
                      }
                      isDemo={isDemo}
                    />
                  ))}
                </div>
              )}
            </section>

            <ScoreMethodologyCard />
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
