import { CheckCircle2, Lock, Save, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, SeverityBadge } from '../components/Badge';
import { ScoreMethodologyCard } from '../components/ScoreMethodologyCard';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';

const RULES = [
  { id: 'vibeshield.secrets.aws-access-key', title: 'Hardcoded AWS Access Key ID', severity: 'critical', category: 'Secrets', cwe: 'CWE-798' },
  { id: 'vibeshield.secrets.aws-secret-key-assignment', title: 'Hardcoded AWS Secret Access Key', severity: 'critical', category: 'Secrets', cwe: 'CWE-798' },
  { id: 'vibeshield.secrets.private-key-exposure', title: 'Exposed Private Cryptographic Key', severity: 'critical', category: 'Secrets', cwe: 'CWE-321' },
  { id: 'vibeshield.node.unsafe-child-process', title: 'Unsafe child_process Shell Execution', severity: 'critical', category: 'Command Injection', cwe: 'CWE-78' },
  { id: 'vibeshield.secrets.hardcoded-api-key', title: 'Hardcoded API Key or Service Token', severity: 'high', category: 'Secrets', cwe: 'CWE-798' },
  { id: 'vibeshield.secrets.hardcoded-password-token', title: 'Hardcoded Password or Auth Token', severity: 'high', category: 'Secrets', cwe: 'CWE-798' },
  { id: 'vibeshield.js.unsafe-eval', title: 'Unsafe eval() Code Execution', severity: 'high', category: 'Code Execution', cwe: 'CWE-95' },
  { id: 'vibeshield.js.dynamic-function', title: 'Dynamic Function() Constructor', severity: 'high', category: 'Code Execution', cwe: 'CWE-95' },
  { id: 'vibeshield.python.unsafe-eval-exec', title: 'Unsafe Python eval() / exec()', severity: 'high', category: 'Code Execution', cwe: 'CWE-95' },
  { id: 'vibeshield.tls.disabled-verification-js', title: 'Disabled TLS Verification (JS/TS)', severity: 'high', category: 'Transport Security', cwe: 'CWE-295' },
  { id: 'vibeshield.tls.disabled-verification-python', title: 'Disabled TLS Verification (Python)', severity: 'high', category: 'Transport Security', cwe: 'CWE-295' },
  { id: 'vibeshield.tls.disabled-verification-env', title: 'TLS Verification Disabled in Config', severity: 'high', category: 'Transport Security', cwe: 'CWE-295' },
  { id: 'vibeshield.js.unsafe-innerhtml', title: 'Unsafe innerHTML / DOM Injection Sink', severity: 'medium', category: 'XSS', cwe: 'CWE-79' },
  { id: 'vibeshield.react.dangerously-set-inner-html', title: 'Dangerous dangerouslySetInnerHTML', severity: 'medium', category: 'XSS', cwe: 'CWE-79' },
];

export function PoliciesPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [filter, setFilter] = useState('all');
  const [policy, setPolicy] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
    api.getPolicies().then((r) => setPolicy(r.policy)).catch(() => {});
  }, []);

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    if (!policy) return;
    setFeedback('');
    setError('');
    try {
      const res = await api.updatePolicies({
        blockOnCritical: Boolean(policy.blockOnCritical),
        blockOnHighCves: Boolean(policy.blockOnHighCves),
        requireReviewerApproval: Boolean(policy.requireReviewerApproval),
        minScoreThreshold: Number(policy.minScoreThreshold),
        defaultAppVisibility: policy.defaultAppVisibility,
        autoArchiveDays: Number(policy.autoArchiveDays),
        deploymentTargetLabel: policy.deploymentTargetLabel,
      });
      setPolicy(res.policy);
      setFeedback('Workspace enforcement policy saved to MongoDB and applied to future scans.');
    } catch (err) {
      setError(err.message);
    }
  };

  const visibleRules = filter === 'all' ? RULES : RULES.filter((r) => r.severity === filter);

  return (
    <DashboardLayout title="Policies & Rules" crumb="Governance" health={health}>
      <div className="page-stack animate-in">
        <div className="ops-header">
          <div>
            <span className="kicker">Control Plane Policies</span>
            <h1 className="page-title" style={{ marginTop: 6 }}>Security Policy & Rule Registry</h1>
            <p className="page-subtitle">
              Live status of VibeShield’s four enforcement gates and all 14 original Semgrep rules.
            </p>
          </div>
          <Badge variant="safe">server/rules/vibeshield.yml</Badge>
        </div>

        {/* 4 Enforcement Pillars */}
        <section className="policy-grid" aria-label="Control plane policy pillars">
          <div className="policy-tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Lock size={16} style={{ color: 'var(--emerald)' }} />
              <Badge variant={health?.database?.connected ? 'safe' : 'medium'}>
                {health?.database?.connected ? 'Active' : 'Check DB'}
              </Badge>
            </div>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: 15, marginTop: 4 }}>
              Token Isolation
            </strong>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              256-bit random access tokens stored as SHA-256 hashes. No public scan listings.
            </span>
          </div>

          <div className="policy-tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <CheckCircle2 size={16} style={{ color: 'var(--emerald)' }} />
              <Badge variant="safe">Enforced</Badge>
            </div>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: 15, marginTop: 4 }}>
              Secret Redaction
            </strong>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              AWS, API tokens, PEM keys, JWTs & passwords masked before storage or LLM calls.
            </span>
          </div>

          <div className="policy-tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Terminal size={16} style={{ color: 'var(--emerald)' }} />
              <Badge variant={health?.semgrep?.available ? 'safe' : 'medium'}>
                {health?.semgrep?.available ? `v${health.semgrep.version}` : 'Unavailable'}
              </Badge>
            </div>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: 15, marginTop: 4 }}>
              Semgrep CE Engine
            </strong>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Spawned with shell: false, 60s timeout, 60-file / 1 MB cap, zero code execution.
            </span>
          </div>

          <div className="policy-tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Sparkles size={16} style={{ color: 'var(--emerald)' }} />
              <Badge variant={health?.ai?.configured ? 'safe' : 'medium'}>
                {health?.ai?.configured ? 'Configured' : 'No Key'}
              </Badge>
            </div>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: 15, marginTop: 4 }}>
              AI Model Gateway
            </strong>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {health?.ai?.model || 'gemini-3.5-flash-lite'} · JSON schema validated · ID-locked.
            </span>
          </div>
        </section>

        {/* Editable Workspace Enforcement Gate */}
        {policy && (
          <form onSubmit={handleSavePolicy} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <h2 className="card-title">Release Gate Enforcement Policy</h2>
                <p className="card-subtitle">
                  Evaluated automatically on every scan and Shadow AI app onboarding.
                  {!isAdmin && ' Sign in as Admin on Team & Audit to modify.'}
                </p>
              </div>
              {isAdmin && (
                <button type="submit" className="btn btn-primary btn-sm">
                  <Save size={13} /> Save policy
                </button>
              )}
            </div>

            {feedback && <div className="ctrl-banner ok">{feedback}</div>}
            {error && <div className="ctrl-banner err">{error}</div>}

            <div className="ctrl-form-grid-3">
              <label className="ctrl-check">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={Boolean(policy.blockOnCritical)}
                  onChange={(e) => setPolicy({ ...policy, blockOnCritical: e.target.checked })}
                />
                <span>Block release on Critical Semgrep findings</span>
              </label>
              <label className="ctrl-check">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={Boolean(policy.blockOnHighCves)}
                  onChange={(e) => setPolicy({ ...policy, blockOnHighCves: e.target.checked })}
                />
                <span>Block release on Critical/High OSV CVEs</span>
              </label>
              <label className="ctrl-check">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={Boolean(policy.requireReviewerApproval)}
                  onChange={(e) => setPolicy({ ...policy, requireReviewerApproval: e.target.checked })}
                />
                <span>Require reviewer approval before release</span>
              </label>
            </div>

            <div className="ctrl-form-grid-4">
              <label className="ctrl-field">
                <span>Min score threshold (0-100)</span>
                <input type="number" min={0} max={100} disabled={!isAdmin} className="ctrl-input" value={policy.minScoreThreshold ?? 65} onChange={(e) => setPolicy({ ...policy, minScoreThreshold: Number(e.target.value) })} />
              </label>
              <label className="ctrl-field">
                <span>Default app visibility</span>
                <select disabled={!isAdmin} className="ctrl-input" value={policy.defaultAppVisibility || 'private'} onChange={(e) => setPolicy({ ...policy, defaultAppVisibility: e.target.value })}>
                  <option value="private">private</option>
                  <option value="workspace">workspace</option>
                </select>
              </label>
              <label className="ctrl-field">
                <span>Auto-archive stale apps (days)</span>
                <input type="number" min={7} max={730} disabled={!isAdmin} className="ctrl-input" value={policy.autoArchiveDays ?? 90} onChange={(e) => setPolicy({ ...policy, autoArchiveDays: Number(e.target.value) })} />
              </label>
              <label className="ctrl-field">
                <span>Default deployment destination</span>
                <input disabled={!isAdmin} className="ctrl-input" value={policy.deploymentTargetLabel || ''} onChange={(e) => setPolicy({ ...policy, deploymentTargetLabel: e.target.value })} />
              </label>
            </div>
          </form>
        )}

        {/* Active Semgrep Rules Table */}
        <section className="card">
          <div
            className="card-pad"
            style={{
              borderBottom: '1px solid var(--line-dim)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={16} style={{ color: 'var(--emerald)' }} />
                Active Static-Analysis Rules ({visibleRules.length})
              </h2>
              <p className="card-subtitle">
                Authored exclusively for VibeShield — no restricted semgrep-rules registry bundled.
              </p>
            </div>

            <div className="chip-group">
              {['all', 'critical', 'high', 'medium'].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  className={`chip ${filter === sev ? 'active' : ''}`}
                  onClick={() => setFilter(sev)}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Rule Title</th>
                  <th>Rule ID</th>
                  <th>Category</th>
                  <th>CWE</th>
                </tr>
              </thead>
              <tbody>
                {visibleRules.map((rule) => (
                  <tr key={rule.id}>
                    <td><SeverityBadge severity={rule.severity} /></td>
                    <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{rule.title}</td>
                    <td className="mono" style={{ fontSize: 11.5, color: 'var(--emerald)' }}>{rule.id}</td>
                    <td>{rule.category}</td>
                    <td className="mono" style={{ fontSize: 11.5 }}>{rule.cwe}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <ScoreMethodologyCard />
      </div>
    </DashboardLayout>
  );
}
