import {
  ArrowRight,
  Cpu,
  ExternalLink,
  EyeOff,
  FileSearch,
  GitBranch,
  Lock,
  Shield,
  ShieldAlert,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { ScanForm } from '../components/ScanForm';
import { ScoreGauge } from '../components/ScoreGauge';
import { MarketingLayout } from '../layouts/MarketingLayout';

const FEATURES = [
  {
    icon: FileSearch,
    title: 'Deterministic Semgrep Engine',
    description:
      'Original local static-analysis rules detect hardcoded secrets, AWS keys, private keys, eval(), DOM XSS sinks, unsafe child_process calls, and disabled TLS checks.',
  },
  {
    icon: EyeOff,
    title: 'Automatic Secret Redaction',
    description:
      'Detected credential values are masked deterministically before saving to MongoDB, returning API responses, or sending excerpts to Gemini.',
  },
  {
    icon: Sparkles,
    title: 'Grounded Gemini AI Guidance',
    description:
      'Gemini explains only verified scanner findings using structured JSON output — never inventing vulnerabilities or receiving raw repository contents.',
  },
  {
    icon: Lock,
    title: 'Zero Code Execution',
    description:
      'Public repositories are fetched as bounded source blobs via the official GitHub REST API into an isolated temp directory and deleted right after scanning.',
  },
  {
    icon: ShieldAlert,
    title: 'Transparent Risk Scoring',
    description:
      'A documented score starts at 100 and deducts 25 (Critical), 15 (High), 8 (Medium), and 3 (Low) points — honestly noting static analysis has limits.',
  },
  {
    icon: Terminal,
    title: 'Executive PDF & Token Privacy',
    description:
      'Export clean PDF audit reports and view saved scan history through cryptographically random browser-linked access tokens instead of public listings.',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Validate & Fetch',
    description:
      'Strictly verifies HTTPS public github.com URLs and pulls up to 60 source/config files (1 MB max) via GitHub REST API.',
  },
  {
    num: '02',
    title: 'Isolate & Scan',
    description:
      'Executes Semgrep CLI with shell disabled against VibeShield’s local rules inside a temporary directory that always cleans up.',
  },
  {
    num: '03',
    title: 'Redact & Score',
    description:
      'Suppresses obvious documentation placeholders, masks credential values, and computes the deterministic 0–100 security score.',
  },
  {
    num: '04',
    title: 'Explain & Remediate',
    description:
      'Requests structured remediation steps from Gemini using redacted excerpts only, then exports an optional PDF report.',
  },
];

export function LandingPage() {
  return (
    <MarketingLayout>
      <section className="hero">
        <div className="container">
          <div className="hero-inner animate-in">
            <div className="hero-eyebrow">
              <Shield size={14} style={{ color: 'var(--accent-blue)' }} />
              <span>Build with AI. Scan before you ship.</span>
            </div>

            <h1 className="hero-title">Your code deserves a security check.</h1>

            <p className="hero-subtitle">
              VibeShield audits public GitHub repositories with deterministic Semgrep static analysis,
              redacts detected secrets automatically, and translates findings into prioritized Gemini
              remediation steps.
            </p>

            <div className="hero-scan-box">
              <ScanForm buttonLabel="Scan Repository" />
            </div>

            <div className="hero-cta-row">
              <Link to="/scans/demo" className="btn btn-secondary">
                Explore Sample Report
                <ArrowRight size={15} />
              </Link>
              <Link to="/dashboard" className="btn btn-ghost">
                Open Security Dashboard
              </Link>
            </div>

            <div className="hero-telemetry">
              <span>
                <GitBranch size={14} style={{ color: 'var(--accent-purple)' }} />
                Public GitHub REST API
              </span>
              <span>
                <Cpu size={14} style={{ color: 'var(--accent-blue)' }} />
                Local Semgrep Rules (LGPL 2.1 Engine)
              </span>
              <span>
                <Sparkles size={14} style={{ color: '#c4b5fd' }} />
                Structured Gemini Explanations
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="preview-section">
        <div className="container">
          <div className="preview-window animate-in">
            <div className="preview-bar">
              <div className="preview-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <span className="mono">vibeshield.app/scans/demo</span>
              <Badge variant="demo">Demo Preview Data</Badge>
            </div>
            <div className="preview-body">
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <ScoreGauge score={21} totalFindings={6} size={150} />
                <span className="badge badge-critical">High Risk (Sample)</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div>
                    <div className="mono" style={{ fontSize: 15, fontWeight: 600 }}>
                      acme-demo/vibe-notes-sample
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      Fictional preview dataset illustrating triage & remediation workflow
                    </div>
                  </div>
                  <Link to="/scans/demo" className="btn btn-secondary btn-sm">
                    Open Interactive Demo
                    <ArrowRight size={14} />
                  </Link>
                </div>

                <div className="severity-mini-grid">
                  <div className="severity-mini">
                    <span className="badge badge-critical">Critical</span>
                    <strong className="tabular" style={{ color: '#fda4af', fontSize: 18 }}>2</strong>
                  </div>
                  <div className="severity-mini">
                    <span className="badge badge-high">High</span>
                    <strong className="tabular" style={{ color: '#fdba74', fontSize: 18 }}>1</strong>
                  </div>
                  <div className="severity-mini">
                    <span className="badge badge-medium">Medium</span>
                    <strong className="tabular" style={{ color: '#fcd34d', fontSize: 18 }}>1</strong>
                  </div>
                  <div className="severity-mini">
                    <span className="badge badge-low">Low</span>
                    <strong className="tabular" style={{ color: '#7dd3fc', fontSize: 18 }}>2</strong>
                  </div>
                </div>

                <div className="code-block" style={{ fontSize: 12 }}>
                  <span style={{ color: '#fda4af' }}>[CRITICAL]</span>{' '}
                  <span style={{ color: '#7dd3fc' }}>server/config/storage.js:14</span>
                  {'  '}const accessKeyId = "AKIA***[REDACTED]";
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <span className="section-kicker">Security Architecture</span>
            <h2 className="section-title">Designed for fast, honest pre-ship audits</h2>
            <p className="section-subtitle">
              AI builds software fast, but speed amplifies secret leaks, injection sinks, and
              unsafe defaults. VibeShield separates deterministic detection from AI explanation.
            </p>
          </div>

          <div className="features-grid">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div key={title} className="card card-interactive feature-card">
                <div className="feature-icon">
                  <Icon size={20} />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <span className="section-kicker">How It Works</span>
            <h2 className="section-title">Four isolated steps from URL to remediation</h2>
          </div>

          <div className="steps-grid">
            {STEPS.map((step) => (
              <div key={step.num} className="card step-card">
                <span className="step-num">STEP {step.num}</span>
                <h3 style={{ fontSize: 16 }}>{step.title}</h3>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <span className="section-kicker">Open-Source Foundation</span>
            <h2 className="section-title">Built transparently on open standards</h2>
            <p className="section-subtitle">
              Every rule shipped in VibeShield is authored originally inside this repository — no
              third-party commercial rule packs copied.
            </p>
          </div>

          <div className="oss-grid">
            <div className="card oss-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <h3 style={{ fontSize: 17 }}>Semgrep Community Edition</h3>
                <Badge variant="purple">LGPL 2.1 • Integrated</Badge>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
                Core open-source static-analysis CLI engine executed with shell disabled against
                VibeShield’s own local rule file (<code>server/rules/vibeshield.yml</code>).
              </p>
              <a
                href="https://github.com/semgrep/semgrep"
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--accent-blue)', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 4 }}
              >
                github.com/semgrep/semgrep <ExternalLink size={13} />
              </a>
            </div>

            <div className="card oss-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <h3 style={{ fontSize: 17 }}>OWASP GenAI LLM Top 10</h3>
                <Badge variant="neutral">CC BY-SA 4.0 • Reference</Badge>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
                Used as a security research reference informing VibeShield’s prompt-injection
                isolation, output validation, and AI data-minimization guardrails.
              </p>
              <a
                href="https://github.com/GenAI-Security-Project/GenAI-LLM-Top10"
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--accent-blue)', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 4 }}
              >
                github.com/GenAI-Security-Project/GenAI-LLM-Top10 <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>
      </section>
    </MarketingLayout>
  );
}
