import {
  ArrowLeft,
  Code2,
  Download,
  ExternalLink,
  FileCode2,
  GitBranch,
  LayoutGrid,
  List,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Badge, SeverityBadge } from '../components/Badge';
import { EmptyState, FeedbackBanner, LoadingState } from '../components/FeedbackStates';
import { FindingCard } from '../components/FindingCard';
import { ScoreGauge } from '../components/ScoreGauge';
import { ScoreMethodologyCard } from '../components/ScoreMethodologyCard';
import { SceneFallback } from '../components/three/SceneCanvas';
import { VulnerabilityChart } from '../components/VulnerabilityChart';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';
import { DEMO_REPORT_ID, DEMO_SCAN_REPORT } from '../services/demoReport';
import { exportScanReportPdf } from '../services/pdfExport';
import { removeStoredToken, saveStoredToken } from '../services/tokenStorage';
import { formatBytes, formatDate, getScoreColor } from '../utils/formatters';

const ThreatMapScene = lazy(() => import('../components/three/ThreatMapScene'));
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
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredFinding, setHoveredFinding] = useState(null);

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
      setSelectedId(DEMO_SCAN_REPORT.findings[0]?.id || null);
      return;
    }

    if (location.state?.scan) {
      setScan(location.state.scan);
      setSelectedId(location.state.scan.findings?.[0]?.id || null);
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
        setSelectedId(res.scan?.findings?.[0]?.id || null);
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

  const activeFinding = useMemo(() => {
    if (!scan?.findings?.length) return null;
    return (
      scan.findings.find((f) => f.id === selectedId) ||
      filteredFindings[0] ||
      scan.findings[0]
    );
  }, [scan, selectedId, filteredFindings]);

  const activeAi = activeFinding ? aiMap.get(activeFinding.id) : null;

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
    : scan?.repositoryName || 'Scan Analysis';

  return (
    <DashboardLayout title={pageTitle} crumb="Audit Report" health={health}>
      <div className="page-stack animate-in">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Link to={isDemo ? '/dashboard' : '/history'} className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} />
            {isDemo ? 'Back to Console' : 'Back to Timeline'}
          </Link>

          {scan && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => exportScanReportPdf(scan)}
              >
                <Download size={14} />
                Export PDF
              </button>
              {!isDemo && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  <Trash2 size={14} />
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
            message="This fictional report for acme-demo/vibe-notes-sample demonstrates VibeShield’s interactive 3D Threat Map, findings triage, sample AI guidance, and PDF export. It is not a real repository scan."
          />
        )}

        {loading && (
          <div className="card">
            <LoadingState
              title="Retrieving security report..."
              description="Unlocking sanitized findings via your browser access token."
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
            {/* Summary Telemetry Strip */}
            <section className="results-summary-strip hud-frame">
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <ScoreGauge
                  score={scan.score}
                  totalFindings={scan.severityCounts?.total || 0}
                  size={150}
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
                  {scan.truncated && <Badge variant="medium">MVP Cap Applied</Badge>}
                </div>

                <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {isDemo ? (
                    <span className="mono" style={{ color: 'var(--text-muted)' }}>
                      {scan.repositoryUrl} (fictional)
                    </span>
                  ) : (
                    <a
                      href={scan.repositoryUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mono"
                      style={{ color: 'var(--cyan)', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    >
                      {scan.repositoryUrl} <ExternalLink size={12} />
                    </a>
                  )}
                  <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <GitBranch size={13} style={{ color: 'var(--cyan)' }} />
                    {scan.defaultBranch}
                  </span>
                </div>

                <div className="results-meta-grid">
                  <div className="meta-tile">
                    <div className="meta-tile-label">Scan Date</div>
                    <div className="meta-tile-value" style={{ fontSize: 13 }}>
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
            </section>

            {/* Severity Breakdown Strip */}
            <div className="severity-mini-grid">
              <div className="severity-mini sev-critical">
                <div>
                  <span className="badge badge-critical">Critical</span>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4 }}>-25 PTS</div>
                </div>
                <strong className="tabular" style={{ fontFamily: 'var(--font-display)', fontSize: 28, color: 'var(--critical)' }}>
                  {scan.severityCounts?.critical || 0}
                </strong>
              </div>
              <div className="severity-mini sev-high">
                <div>
                  <span className="badge badge-high">High</span>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4 }}>-15 PTS</div>
                </div>
                <strong className="tabular" style={{ fontFamily: 'var(--font-display)', fontSize: 28, color: 'var(--high)' }}>
                  {scan.severityCounts?.high || 0}
                </strong>
              </div>
              <div className="severity-mini sev-medium">
                <div>
                  <span className="badge badge-medium">Medium</span>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4 }}>-8 PTS</div>
                </div>
                <strong className="tabular" style={{ fontFamily: 'var(--font-display)', fontSize: 28, color: 'var(--medium)' }}>
                  {scan.severityCounts?.medium || 0}
                </strong>
              </div>
              <div className="severity-mini sev-low">
                <div>
                  <span className="badge badge-low">Low</span>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4 }}>-3 PTS</div>
                </div>
                <strong className="tabular" style={{ fontFamily: 'var(--font-display)', fontSize: 28, color: 'var(--low)' }}>
                  {scan.severityCounts?.low || 0}
                </strong>
              </div>
            </div>

            {/* Policy Gate Verdict + OSV Dependency CVE Check */}
            {(scan.policyEvaluation || scan.dependencies) && (
              <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <strong style={{ fontFamily: 'var(--font-display)', fontSize: 15 }}>Release Policy Gate</strong>
                    <Badge
                      variant={
                        scan.policyEvaluation?.status === 'blocked'
                          ? 'critical'
                          : scan.policyEvaluation?.status === 'needs_review'
                            ? 'medium'
                            : 'safe'
                      }
                    >
                      {(scan.policyEvaluation?.status || 'pass').replace('_', ' ')}
                    </Badge>
                  </div>
                  <div className="ctrl-mono-dim">
                    OSV Dependencies:{' '}
                    {scan.dependencies?.status === 'completed'
                      ? `${scan.dependencies.totalPackages} pkg checked · ${scan.dependencies.vulnerableCount} CVE(s)`
                      : scan.dependencies?.status === 'unavailable'
                        ? 'OSV unavailable'
                        : 'No supported manifests'}
                  </div>
                </div>

                {scan.policyEvaluation?.violations?.length > 0 && (
                  <div className="ctrl-violations">
                    <ShieldAlert size={14} style={{ flexShrink: 0, color: 'var(--ember)' }} />
                    <div>
                      {scan.policyEvaluation.violations.map((v, idx) => (
                        <div key={idx}>{v}</div>
                      ))}
                    </div>
                  </div>
                )}

                {scan.dependencies?.vulnerabilities?.length > 0 && (
                  <div className="ctrl-cve-strip">
                    {scan.dependencies.vulnerabilities.slice(0, 6).map((v) => (
                      <div key={`${v.packageName}-${v.id}`} className="ctrl-cve-pill">
                        <SeverityBadge severity={v.severity} />
                        <strong>{v.packageName}@{v.installedVersion}</strong>
                        <span className="ctrl-mono-dim">{v.id}</span>
                        <code>{v.upgradeCommand}</code>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Interactive 3D Threat Map + Active Vulnerability Inspector */}
            <section className="threat-console-grid">
              <div className="threat-map-viewport hud-frame" aria-label="Interactive 3D threat vector map">
                <div className="globe-hud-top">
                  <span className="badge badge-cyan">
                    3D THREAT RADAR // {scan.findings?.length || 0} VECTORS
                  </span>
                  <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    CLICK NODE TO INSPECT
                  </span>
                </div>

                <Suspense fallback={<SceneFallback label="RENDERING THREAT RADAR..." />}>
                  <ThreatMapScene
                    findings={filteredFindings.length > 0 ? filteredFindings : scan.findings || []}
                    selectedId={activeFinding?.id || null}
                    onSelectFinding={(id) => setSelectedId(id)}
                    onHoverFinding={setHoveredFinding}
                  />
                </Suspense>

                {hoveredFinding && (
                  <div className="globe-node-tooltip">
                    <div style={{ color: 'var(--cyan)', fontWeight: 700 }}>{hoveredFinding.title}</div>
                    <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                      {hoveredFinding.filePath}:{hoveredFinding.line}
                    </div>
                  </div>
                )}

                <div className="globe-hud-bottom">
                  <span>INNER: CRIT • R2: HIGH • R3: MED • OUTER: LOW</span>
                  <span>{(scan.findings?.length || 0) === 0 ? 'ZERO RULE MATCHES' : 'DRAG TO ORBIT'}</span>
                </div>
              </div>

              <aside className="threat-inspector-panel hud-frame" aria-label="Selected finding inspector">
                {activeFinding ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span className="kicker">Node Inspector</span>
                      <SeverityBadge severity={activeFinding.severity} />
                    </div>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, lineHeight: 1.25 }}>
                      {activeFinding.title}
                    </h2>
                    <div className="finding-loc">
                      <FileCode2 size={13} />
                      <span>
                        {activeFinding.filePath}:{activeFinding.line}
                      </span>
                    </div>
                    <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      RULE // {activeFinding.ruleId}
                    </div>

                    <div>
                      <div className="finding-section-label">
                        <Code2 size={11} />
                        Redacted Semgrep Evidence
                      </div>
                      <pre className="code-block" style={{ fontSize: 11.5 }}>
                        <code>{activeFinding.evidence}</code>
                      </pre>
                    </div>

                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                      {activeAi ? activeAi.simpleExplanation : activeFinding.explanation}
                    </div>

                    <div
                      style={{
                        borderTop: '1px solid var(--line-dim)',
                        paddingTop: 10,
                        marginTop: 'auto',
                      }}
                    >
                      <div className="finding-section-label" style={{ color: activeAi ? 'var(--cyan)' : 'var(--text-muted)' }}>
                        <Sparkles size={11} />
                        {activeAi
                          ? isDemo
                            ? 'Sample AI Fix'
                            : 'Gemini Recommended Fix'
                          : 'Scanner Recommended Fix'}
                      </div>
                      <p style={{ fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.55 }}>
                        {activeAi?.remediationSteps?.[0] || activeFinding.recommendedFix}
                      </p>
                    </div>
                  </>
                ) : (
                  <EmptyState
                    icon={ShieldCheck}
                    title="Radar Clear — 0 Matches"
                    description="Static rules did not flag any patterns inside the scanned files. Remember: zero matches is not a penetration test."
                  />
                )}
              </aside>
            </section>

            {/* AI Security Briefing + Distribution Donut */}
            <div className="dashboard-split">
              <section className="card hud-frame card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Sparkles size={15} style={{ color: 'var(--cyan)' }} />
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
                          <Loader2 size={13} className="spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Sparkles size={13} />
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
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', borderTop: '1px solid var(--line-dim)', paddingTop: 10 }}>
                      {scan.aiAnalysis.overallRiskAssessment}
                      {scan.aiAnalysis.model && (
                        <div className="mono" style={{ marginTop: 4, color: 'var(--cyan)' }}>
                          MODEL // {scan.aiAnalysis.model}
                        </div>
                      )}
                    </div>
                  </>
                ) : scan.aiAnalysis?.status === 'no_findings' ? (
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.6 }}>
                    Zero rule matches were reported by Semgrep across scanned files. Continue auditing
                    dependencies, auth logic, and runtime configuration separately.
                  </p>
                ) : (
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.6 }}>
                    Click <strong>Analyze with Gemini</strong> to generate plain-English explanations,
                    impact summaries, remediation steps, and safe code examples for these{' '}
                    {scan.findings?.length || 0} findings.
                  </p>
                )}
              </section>

              <section className="card card-pad">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Severity Breakdown</h2>
                    <p className="card-subtitle">Proportional finding density</p>
                  </div>
                </div>
                <VulnerabilityChart counts={scan.severityCounts} variant="donut" height={210} />
              </section>
            </div>

            {/* Findings Filters, Search, Cards / Table Toggle */}
            <section className="page-stack" style={{ gap: 12 }}>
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
                        {sev}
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
                      <LayoutGrid size={12} />
                      Cards
                    </button>
                    <button
                      type="button"
                      className={`chip ${viewMode === 'table' ? 'active' : ''}`}
                      onClick={() => setViewMode('table')}
                      aria-pressed={viewMode === 'table'}
                    >
                      <List size={12} />
                      Table
                    </button>
                  </div>

                  <div className="search-box">
                    <Search size={13} />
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
                    description="Zero matches does not guarantee complete security — perform dependency audits, manual review, and runtime testing."
                  />
                </div>
              ) : filteredFindings.length === 0 ? (
                <div className="card">
                  <EmptyState
                    icon={Search}
                    title="No findings match your filters"
                    description="Clear your search query or reset to All severities."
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
                          <tr
                            key={finding.id}
                            className={selectedId === finding.id ? 'selected-row' : ''}
                            onClick={() => setSelectedId(finding.id)}
                            style={{ cursor: 'pointer' }}
                          >
                            <td>
                              <SeverityBadge severity={finding.severity} />
                            </td>
                            <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                              {finding.title}
                            </td>
                            <td className="mono" style={{ fontSize: 11.5, color: 'var(--cyan)' }}>
                              {finding.filePath}:{finding.line}
                            </td>
                            <td className="mono" style={{ fontSize: 11 }}>
                              {finding.ruleId}
                            </td>
                            <td>
                              <Badge variant={aiMap.has(finding.id) ? 'cyan' : 'neutral'}>
                                {aiMap.has(finding.id) ? (isDemo ? 'Sample' : 'Ready') : '—'}
                              </Badge>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedId(finding.id);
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
                      expanded={selectedId === finding.id}
                      onToggle={() =>
                        setSelectedId((prev) => (prev === finding.id ? null : finding.id))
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
