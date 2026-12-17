import { BookOpen, Cpu, ExternalLink, Lock, Shield, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { ScoreMethodologyCard } from '../components/ScoreMethodologyCard';
import { MarketingLayout } from '../layouts/MarketingLayout';

export function AboutPage() {
  return (
    <MarketingLayout>
      <div className="container" style={{ paddingTop: 56 }}>
        <div className="page-stack animate-in" style={{ gap: 28 }}>
          <div style={{ maxWidth: 740 }}>
            <Badge variant="purple" className="">
              About VibeShield
            </Badge>
            <h1 className="section-title" style={{ marginTop: 14, fontSize: 'clamp(1.9rem, 3.6vw, 2.7rem)' }}>
              Build with AI. Scan before you ship.
            </h1>
            <p className="section-subtitle" style={{ marginTop: 10 }}>
              VibeShield is an independent full-stack security auditing platform designed for
              fast-moving developers shipping AI-assisted applications. It pairs deterministic static
              analysis with carefully constrained Gemini explanations so teams catch obvious
              vulnerabilities before deploying to production.
            </p>
          </div>

          <div className="about-grid">
            <section className="card card-pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="feature-icon" style={{ width: 36, height: 36 }}>
                  <Sparkles size={18} />
                </div>
                <h2 className="card-title" style={{ fontSize: 17 }}>
                  Startup Inspiration: Isomorph
                </h2>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.65 }}>
                VibeShield is inspired by the problem highlighted by{' '}
                <strong>Isomorph</strong>, an Indian enterprise AI governance startup that emerged
                from stealth on <strong>December 3, 2026</strong> after raising{' '}
                <strong>$3.5 million in seed funding led by RTP Global</strong>. As AI coding tools
                accelerate app creation, organizations need practical guardrails around security,
                data exposure, and governance.
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                VibeShield is a completely original implementation and does not copy Isomorph’s
                branding, UI, or proprietary product.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 4 }}>
                <a
                  href="https://isomorph.ai/"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--accent-blue)', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  Isomorph Website <ExternalLink size={13} />
                </a>
                <a
                  href="https://entrepreneur.economictimes.indiatimes.com/news/funding/isomorph-raises-3-5-million-in-seed-funding-round-led-by-rtp-global/136407601"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--accent-blue)', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  Economic Times Funding Report <ExternalLink size={13} />
                </a>
              </div>
            </section>

            <section className="card card-pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="feature-icon" style={{ width: 36, height: 36 }}>
                  <Lock size={18} />
                </div>
                <h2 className="card-title" style={{ fontSize: 17 }}>
                  Safety & Architectural Guardrails
                </h2>
              </div>
              <ul className="remediation-list" style={{ fontSize: 13.8, gap: 8 }}>
                <li>Strictly validates public HTTPS github.com repository URLs and rejects local/IP addresses.</li>
                <li>Never executes user-submitted code; fetches bounded blobs via official GitHub REST API.</li>
                <li>Spawns Semgrep with an argument array, <code>shell: false</code>, timeouts, and guaranteed temp-dir cleanup.</li>
                <li>Redacts credential values before storing findings, returning JSON, or calling Gemini.</li>
                <li>Uses Gemini solely to explain verified findings — never to invent vulnerabilities.</li>
                <li>Protects scan reports with hashed 256-bit access tokens instead of public listings.</li>
              </ul>
            </section>
          </div>

          <section className="card card-pad-lg">
            <div className="card-header">
              <div>
                <h2 className="card-title" style={{ fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <BookOpen size={17} style={{ color: 'var(--accent-blue)' }} />
                  Open-Source References & Licenses
                </h2>
                <p className="card-subtitle">
                  Verified license terms and exact integration scope
                </p>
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
                        style={{ color: 'var(--accent-blue)', fontWeight: 600 }}
                      >
                        semgrep/semgrep
                      </a>
                    </td>
                    <td>
                      <Badge variant="purple">LGPL 2.1</Badge>
                    </td>
                    <td>Integrated CLI Engine</td>
                    <td>
                      Core static-analysis engine executed against VibeShield’s own original rules
                      in <code>server/rules/vibeshield.yml</code>. Official <code>semgrep-rules</code>{' '}
                      uses a separate license (Semgrep Rules License v1.0) and is intentionally NOT used.
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <a
                        href="https://github.com/GenAI-Security-Project/GenAI-LLM-Top10"
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: 'var(--accent-blue)', fontWeight: 600 }}
                      >
                        OWASP GenAI LLM Top 10
                      </a>
                    </td>
                    <td>
                      <Badge variant="neutral">CC BY-SA 4.0</Badge>
                    </td>
                    <td>Research Reference</td>
                    <td>
                      Referenced to design prompt-injection defense, output schema validation, and
                      sensitive-data redaction around Gemini API usage.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <ScoreMethodologyCard />

          <div className="card card-pad" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Cpu size={20} style={{ color: 'var(--accent-purple)' }} />
              <div>
                <div style={{ fontWeight: 600 }}>Ready to try VibeShield?</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Inspect the sample report or scan a public GitHub repository.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <Link to="/scans/demo" className="btn btn-secondary btn-sm">
                View Sample Report
              </Link>
              <Link to="/dashboard" className="btn btn-primary btn-sm">
                <Shield size={14} />
                Open Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    </MarketingLayout>
  );
}
