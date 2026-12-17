import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Cpu,
  ExternalLink,
  EyeOff,
  FileSearch,
  Lock,
  ShieldAlert,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { ScanForm } from '../components/ScanForm';
import { SceneFallback } from '../components/three/SceneCanvas';
import { useReducedMotion } from '../hooks/useViewport';
import { MarketingLayout } from '../layouts/MarketingLayout';

gsap.registerPlugin(ScrollTrigger);

const ShieldScene = lazy(() => import('../components/three/ShieldScene'));

const CAPABILITIES = [
  {
    idx: 'CAP // 01',
    icon: FileSearch,
    title: 'Deterministic Semgrep Engine',
    description:
      'Original local rules detect AWS keys, private keys, hardcoded credentials, eval(), Function(), DOM XSS sinks, unsafe child_process calls, and disabled TLS checks.',
  },
  {
    idx: 'CAP // 02',
    icon: EyeOff,
    title: 'Pre-Storage Secret Redaction',
    description:
      'Detected credential values are masked deterministically before saving to MongoDB, returning API responses, or transmitting excerpts to Gemini.',
  },
  {
    idx: 'CAP // 03',
    icon: Sparkles,
    title: 'Grounded Gemini Explanations',
    description:
      'Structured JSON output explains only verified Semgrep finding IDs — never inventing vulnerabilities or receiving raw repository contents.',
  },
  {
    idx: 'CAP // 04',
    icon: Lock,
    title: 'Isolated Archive Ingestion',
    description:
      'Downloads public GitHub branch tarballs in 2 API calls with strict SSRF host pinning, symlink skipping, 60-file / 1 MB caps, and zero code execution.',
  },
  {
    idx: 'CAP // 05',
    icon: ShieldAlert,
    title: 'Transparent Risk Scoring',
    description:
      'Deterministic score starts at 100 and subtracts 25 Critical, 15 High, 8 Medium, and 3 Low — honestly flagging that static checks are not exhaustive.',
  },
  {
    idx: 'CAP // 06',
    icon: Terminal,
    title: 'Token Privacy & PDF Export',
    description:
      'Browser-linked 256-bit access tokens are SHA-256 hashed in MongoDB. Export executive PDF audit reports directly from sanitized findings.',
  },
];

const PIPELINE = [
  { num: '01', title: 'Validate & Fetch', body: 'Enforces HTTPS public github.com URLs and streams the branch archive inside strict size limits.' },
  { num: '02', title: 'Isolate & Scan', body: 'Spawns Semgrep CLI with shell disabled inside a temp directory removed unconditionally in finally.' },
  { num: '03', title: 'Redact & Score', body: 'Suppresses obvious doc placeholders, masks credentials, and calculates the deterministic 0–100 score.' },
  { num: '04', title: 'Explain & Export', body: 'Requests validated Gemini remediation steps from redacted excerpts and compiles optional PDF reports.' },
];

export function LandingPage() {
  const [scanning, setScanning] = useState(false);
  const rootRef = useRef(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion || !rootRef.current) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform',
      });

      gsap.utils.toArray('.scroll-reveal').forEach((section) => {
        gsap.from(section, {
          y: 26,
          opacity: 0,
          duration: 0.7,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: section,
            start: 'top 84%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <MarketingLayout heroFlush>
      <div ref={rootRef}>
        {/* Full-screen Interactive 3D Shield Hero */}
        <section className="hero-3d" aria-label="VibeShield 3D hero">
          <div className="hero-canvas-layer">
            <Suspense fallback={<SceneFallback label="INITIALIZING 3D SHIELD..." />}>
              <ShieldScene scanning={scanning} />
            </Suspense>
          </div>
          <div className="hero-vignette" aria-hidden="true" />

          <div className="hero-overlay">
            <div className="hero-copy">
              <span className="kicker hero-reveal">
                {scanning ? 'SCAN SEQUENCE ACTIVE' : 'Build with AI. Scan before you ship.'}
              </span>

              <h1 className="hero-title-3d hero-reveal">
                Your code.
                <br />
                Your security.
                <br />
                <span className="accent-line">Our mission.</span>
              </h1>

              <p className="hero-sub-3d hero-reveal">
                Find vulnerabilities before they reach production. Deterministic Semgrep static
                analysis paired with redacted, schema-validated Gemini remediation.
              </p>

              <div className="hero-command-panel hud-frame hero-reveal">
                <ScanForm
                  buttonLabel="Scan Repository"
                  onScanningChange={setScanning}
                />
              </div>

              <div className="hero-actions-row hero-reveal">
                <Link to="/scans/demo" className="btn btn-secondary">
                  Explore Sample Report
                  <ArrowRight size={14} />
                </Link>
                <Link to="/dashboard" className="btn btn-ghost">
                  Open Cyber Ops Console
                </Link>
              </div>
            </div>

            <div className="hero-hud-column" aria-hidden="true">
              <div className="hud-readout">
                ENGINE // SEMGREP CE
                <strong>{scanning ? 'ACTIVE SWEEP' : 'LOCAL RULES READY'}</strong>
              </div>
              <div className="hud-readout">
                AI LAYER // @GOOGLE/GENAI
                <strong>REDACTED EXCERPTS ONLY</strong>
              </div>
            </div>
          </div>

          <div className="hero-bottom-strip">
            <span>01 // Public GitHub REST Tarball</span>
            <span>02 // 14 Original Semgrep Rules</span>
            <span>03 // Zero Code Execution</span>
            <span>04 // Token-Isolated MongoDB</span>
          </div>
        </section>

        {/* Capabilities Matrix */}
        <section className="lab-section">
          <div className="container scroll-reveal">
            <div className="section-head-split">
              <div>
                <span className="kicker">01 // Security Architecture</span>
                <h2 className="section-title">Engineered for pre-ship verification</h2>
              </div>
              <p className="section-lead">
                AI accelerates coding — and amplifies leaked keys, unsafe execution sinks, and broken
                TLS defaults. VibeShield enforces deterministic detection before AI ever explains a
                finding.
              </p>
            </div>

            <div className="capability-matrix">
              {CAPABILITIES.map(({ idx, icon: Icon, title, description }) => (
                <article key={idx} className="capability-cell">
                  <div className="cap-idx">
                    <span>{idx}</span>
                    <Icon size={15} />
                  </div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Horizontal Scan Pipeline */}
        <section className="lab-section">
          <div className="container scroll-reveal">
            <div className="section-head-split">
              <div>
                <span className="kicker">02 // Execution Pipeline</span>
                <h2 className="section-title">Four isolated stages from URL to report</h2>
              </div>
              <p className="section-lead">
                Every scan runs inside a freshly provisioned temporary directory with strict timeouts,
                non-shell process invocation, and unconditional cleanup.
              </p>
            </div>

            <div className="pipeline-track">
              {PIPELINE.map((step) => (
                <div key={step.num} className="pipeline-step">
                  <span className="pipeline-num tabular">{step.num}</span>
                  <h3 style={{ fontSize: 16, fontWeight: 600 }}>{step.title}</h3>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Open-Source Foundation */}
        <section className="lab-section" style={{ borderBottom: 'none' }}>
          <div className="container scroll-reveal">
            <div className="section-head-split">
              <div>
                <span className="kicker">03 // Open-Source Foundation</span>
                <h2 className="section-title">Transparent licensing, original rules</h2>
              </div>
              <p className="section-lead">
                Built on audited open standards without bundling restricted commercial rule
                registries.
              </p>
            </div>

            <div className="oss-split">
              <div className="card hud-frame card-pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <h3 style={{ fontSize: 18 }}>Semgrep Community Edition</h3>
                  <Badge variant="cyan">LGPL 2.1 // Integrated</Badge>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.6 }}>
                  Executed as the core static-analysis CLI engine against VibeShield’s own local
                  rules in <code>server/rules/vibeshield.yml</code>. Separate{' '}
                  <code>semgrep-rules</code> registry is intentionally excluded.
                </p>
                <a
                  href="https://github.com/semgrep/semgrep"
                  target="_blank"
                  rel="noreferrer"
                  className="mono"
                  style={{ color: 'var(--cyan)', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 4 }}
                >
                  github.com/semgrep/semgrep <ExternalLink size={12} />
                </a>
              </div>

              <div className="card hud-frame card-pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <h3 style={{ fontSize: 18 }}>OWASP GenAI LLM Top 10</h3>
                  <Badge variant="neutral">CC BY-SA 4.0 // Reference</Badge>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.6 }}>
                  Research reference informing VibeShield’s prompt-injection isolation, structured
                  output validation, and sensitive-data minimization around Gemini API requests.
                </p>
                <a
                  href="https://github.com/GenAI-Security-Project/GenAI-LLM-Top10"
                  target="_blank"
                  rel="noreferrer"
                  className="mono"
                  style={{ color: 'var(--cyan)', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 4 }}
                >
                  github.com/GenAI-Security-Project/GenAI-LLM-Top10 <ExternalLink size={12} />
                </a>
              </div>
            </div>

            <div
              className="card card-pad"
              style={{
                marginTop: 28,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Cpu size={18} style={{ color: 'var(--cyan)' }} />
                <div>
                  <div style={{ fontWeight: 600, fontFamily: 'var(--font-display)' }}>
                    Ready to inspect the full operations console?
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    NO ACCOUNT REQUIRED // DEMO REPORT AVAILABLE
                  </div>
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
        </section>
      </div>
    </MarketingLayout>
  );
}
