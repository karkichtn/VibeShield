import { ArrowRight, BookOpen, ExternalLink, Lock, Sparkles } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { ScoreMethodologyCard } from '../components/ScoreMethodologyCard';
import { SceneFallback } from '../components/three/SceneCanvas';
import { MarketingLayout } from '../layouts/MarketingLayout';

const ArchitectureScene = lazy(() => import('../components/three/ArchitectureScene'));

const STAGES = [
  {
    id: 'github',
    num: '01',
    label: 'GitHub REST',
    title: 'Bounded Archive Ingestion',
    detail:
      'Validates strict HTTPS public github.com URLs, fetches repository metadata, and streams the branch tarball in 2 API requests (15 MB compressed / 45 MB decompressed cap). Redirects are pinned strictly to codeload.github.com and api.github.com.',
  },
  {
    id: 'isolate',
    num: '02',
    label: 'Isolated Tmp',
    title: 'Zero-Execution Staging Directory',
    detail:
      'Extracts up to 60 prioritized text source/config files (128 KB each, 1 MB total) inside a fresh temporary directory while skipping symlinks, binaries, lockfiles, and traversal paths. Unconditionally deleted inside finally.',
  },
  {
    id: 'semgrep',
    num: '03',
    label: 'Semgrep CE',
    title: 'Deterministic Static Analysis',
    detail:
      'Spawns Semgrep CLI (LGPL 2.1) with shell: false, an explicit argument array, minimal environment, 60s timeout, and 5 MB stdout ceiling against 14 original rules in server/rules/vibeshield.yml.',
  },
  {
    id: 'redact',
    num: '04',
    label: 'Redactor',
    title: 'Sanitization & Scoring Engine',
    detail:
      'Suppresses obvious documentation placeholders, masks AWS keys, PEM private keys, JWTs, API tokens, and password literals before MongoDB storage, API response, or LLM transmission.',
  },
  {
    id: 'gemini',
    num: '05',
    label: 'Gemini AI',
    title: 'Schema-Validated Explanations',
    detail:
      'Sends only sanitized finding metadata and redacted excerpts to @google/genai. Strips any invented finding IDs, caches results on the Scan document, and never replaces the deterministic scanner.',
  },
];

export function AboutPage() {
  const [activeStageId, setActiveStageId] = useState('semgrep');
  const activeStage = STAGES.find((s) => s.id === activeStageId) || STAGES[2];

  return (
    <MarketingLayout>
      <div className="container" style={{ paddingTop: 48 }}>
        <div className="page-stack animate-in" style={{ gap: 28 }}>
          <div style={{ maxWidth: 780 }}>
            <span className="kicker">System Architecture // About</span>
            <h1 className="section-title" style={{ fontSize: 'clamp(2rem, 3.8vw, 3rem)' }}>
              Build with AI. Scan before you ship.
            </h1>
            <p className="section-lead" style={{ maxWidth: 660, marginTop: 10 }}>
              VibeShield is an independent cybersecurity operations platform that separates
              deterministic static analysis from AI-assisted remediation so developers catch exposed
              secrets and injection sinks before deployment.
            </p>
          </div>

          {/* Interactive 3D Pipeline Visualization */}
          <section aria-label="Interactive 3D security architecture">
            <div className="arch-viewport hud-frame">
              <div className="globe-hud-top">
                <span className="badge badge-cyan">INTERACTIVE 3D PIPELINE // CLICK A STATION</span>
                <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  DRAG TO ORBIT
                </span>
              </div>
              <Suspense fallback={<SceneFallback label="LOADING ARCHITECTURE TOPOLOGY..." />}>
                <ArchitectureScene activeId={activeStageId} onSelect={setActiveStageId} />
              </Suspense>
            </div>

            <div className="arch-stage-strip" role="tablist" aria-label="Pipeline stages">
              {STAGES.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={activeStageId === stage.id}
                  className={`arch-stage-btn ${activeStageId === stage.id ? 'active' : ''}`}
                  onClick={() => setActiveStageId(stage.id)}
                >
                  <div className="meta-label" style={{ color: 'inherit', opacity: 0.72 }}>
                    {stage.num} // STATION
                  </div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 14, marginTop: 4 }}>
                    {stage.label}
                  </div>
                </button>
              ))}
            </div>

            <div className="card card-pad" style={{ borderTop: 'none' }}>
              <span className="kicker">Station {activeStage.num} // Active Spec</span>
              <h2 className="card-title" style={{ fontSize: 18, marginTop: 6 }}>
                {activeStage.title}
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.65, marginTop: 6, maxWidth: 820 }}>
                {activeStage.detail}
              </p>
            </div>
          </section>

          <div className="about-grid">
            <section className="card hud-frame card-pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Sparkles size={17} style={{ color: 'var(--cyan)' }} />
                <h2 className="card-title" style={{ fontSize: 17 }}>
                  Startup Inspiration: Isomorph
                </h2>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.65 }}>
                VibeShield is inspired by the governance challenge addressed by{' '}
                <strong>Isomorph</strong>, an Indian enterprise AI governance startup that emerged
                from stealth on <strong>December 3, 2026</strong> after raising{' '}
                <strong>$3.5 million in seed funding led by RTP Global</strong>. As AI coding tools
                accelerate app creation, engineering teams need fast, verifiable guardrails.
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
                VibeShield is a completely original, independent implementation and does not copy
                Isomorph’s branding, UI, or proprietary product.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 4 }}>
                <a
                  href="https://isomorph.ai/"
                  target="_blank"
                  rel="noreferrer"
                  className="mono"
                  style={{ color: 'var(--cyan)', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  isomorph.ai <ExternalLink size={12} />
                </a>
                <a
                  href="https://entrepreneur.economictimes.indiatimes.com/news/funding/isomorph-raises-3-5-million-in-seed-funding-round-led-by-rtp-global/136407601"
                  target="_blank"
                  rel="noreferrer"
                  className="mono"
                  style={{ color: 'var(--cyan)', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  Economic Times Funding Report <ExternalLink size={12} />
                </a>
              </div>
            </section>

            <section className="card hud-frame card-pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Lock size={17} style={{ color: 'var(--cyan)' }} />
                <h2 className="card-title" style={{ fontSize: 17 }}>
                  Safety & Security Guardrails
                </h2>
              </div>
              <ul className="remediation-list" style={{ gap: 7 }}>
                <li>Accepts only HTTPS public github.com repository URLs; rejects local/IP addresses.</li>
                <li>Never executes user-submitted code; enforces archive download and file-count caps.</li>
                <li>Spawns Semgrep with <code>shell: false</code>, timeouts, and guaranteed temp-dir cleanup.</li>
                <li>Redacts credentials before saving to MongoDB, returning JSON, or calling Gemini.</li>
                <li>Uses Gemini solely to explain verified findings — never to invent vulnerabilities.</li>
                <li>Stores SHA-256-hashed 256-bit access tokens instead of public scan listings.</li>
              </ul>
            </section>
          </div>

          <section className="card card-pad-lg">
            <div className="card-header">
              <div>
                <h2 className="card-title" style={{ fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <BookOpen size={16} style={{ color: 'var(--cyan)' }} />
                  Open-Source References & Verified Licenses
                </h2>
                <p className="card-subtitle">Exact integration scope and license obligations</p>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>License</th>
                    <th>Usage Type</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <a
                        href="https://github.com/semgrep/semgrep"
                        target="_blank"
                        rel="noreferrer"
                        className="mono"
                        style={{ color: 'var(--cyan)', fontWeight: 600 }}
                      >
                        semgrep/semgrep
                      </a>
                    </td>
                    <td><Badge variant="cyan">LGPL 2.1</Badge></td>
                    <td>Integrated CLI Engine</td>
                    <td>
                      Executed against VibeShield’s original rules in{' '}
                      <code>server/rules/vibeshield.yml</code>. Separate{' '}
                      <code>semgrep-rules</code> registry (v1.0 license) is intentionally NOT used.
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <a
                        href="https://github.com/GenAI-Security-Project/GenAI-LLM-Top10"
                        target="_blank"
                        rel="noreferrer"
                        className="mono"
                        style={{ color: 'var(--cyan)', fontWeight: 600 }}
                      >
                        OWASP GenAI LLM Top 10
                      </a>
                    </td>
                    <td><Badge variant="neutral">CC BY-SA 4.0</Badge></td>
                    <td>Research Reference</td>
                    <td>
                      Informed prompt-injection separation, strict JSON schema validation, and
                      sensitive-data minimization around Gemini API calls.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <ScoreMethodologyCard />

          <div
            className="card card-pad"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div>
              <div style={{ fontWeight: 600, fontFamily: 'var(--font-display)' }}>
                Enter the Cyber Operations Console
              </div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                SCAN A PUBLIC REPOSITORY OR EXPLORE THE LABELED DEMO
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <Link to="/scans/demo" className="btn btn-secondary btn-sm">
                Demo Report
              </Link>
              <Link to="/dashboard" className="btn btn-primary btn-sm">
                Launch Console
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </MarketingLayout>
  );
}
