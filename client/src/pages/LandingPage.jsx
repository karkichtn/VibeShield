import {
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  GitBranch,
  Lock,
  Pause,
  Play,
  Sparkles,
  Terminal,
  XCircle,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { ScanForm } from '../components/ScanForm';
import { SceneFallback } from '../components/three/SceneCanvas';
import { useReducedMotion } from '../hooks/useViewport';
import { MarketingLayout } from '../layouts/MarketingLayout';

const IsoCubeHero = lazy(() => import('../components/three/IsoCubeHero'));

const WALKTHROUGH_ROWS = [
  { key: 'SECRETS', risk: 'Keys in code', safe: 'Redacted in vault filter' },
  { key: 'SHELL EXEC', risk: 'String interpolation', safe: 'spawn(shell: false) fix' },
  { key: 'DOM / XSS', risk: 'Unescaped HTML', safe: 'DOMPurify guidance' },
  { key: 'TLS VERIFY', risk: 'Disabled check', safe: 'CA validation enforced' },
  { key: 'AI REVIEW', risk: 'Unchecked output', safe: 'Schema-locked to IDs' },
];

const PIPELINE_STAGES = ['FETCH', 'ISOLATE', 'SEMGREP', 'REDACT', 'REMEDIATE'];

const DECK_VIEWS = [
  {
    id: 'controls',
    title: 'Controls',
    url: 'console.vibeshield.app/controls',
    subtitle: 'Controls & guardrails · 6',
    cards: [
      { cat: 'Access & isolation', status: 'Live', title: 'Token isolation', desc: 'Random 256-bit scan tokens stored as SHA-256 hashes in MongoDB. No public scan listings.', to: '/history' },
      { cat: 'Access & isolation', status: 'Live', title: 'Private-by-default history', desc: 'Browser-linked header auth (X-VibeShield-Tokens) isolates every saved audit report.', to: '/history' },
      { cat: 'Secrets & code', status: 'On', title: 'Pre-storage redactor', desc: 'Masks AWS keys, PEM private keys, JWTs, Bearer tokens, and passwords before saving.', to: '/policies' },
      { cat: 'Secrets & code', status: 'Live', title: '14 original Semgrep rules', desc: 'Detects credentials, eval(), Function(), XSS sinks, shell exec, and disabled TLS checks.', to: '/policies' },
      { cat: 'Delivery & safety', status: 'Live', title: 'Isolated archive runner', desc: 'Streams GitHub branch tarballs in 2 API calls with symlink blocking and 60s timeout.', to: '/about' },
      { cat: 'AI gateway', status: 'On', title: 'Gemini schema lock', desc: 'Uses @google/genai responseJsonSchema and strips any invented finding IDs.', to: '/scans/demo' },
    ],
  },
  {
    id: 'security',
    title: 'Security',
    url: 'console.vibeshield.app/security',
    subtitle: 'Static-analysis coverage · 14 rules',
    cards: [
      { cat: 'Critical (-25)', status: 'Live', title: 'AWS & private keys', desc: 'Flags AKIA/ASIA access keys, secret assignments, and embedded PEM private key headers.', to: '/policies' },
      { cat: 'Critical (-25)', status: 'Live', title: 'child_process shell exec', desc: 'Catches exec(), execSync(), and spawn/execFile calls with shell: true.', to: '/policies' },
      { cat: 'High (-15)', status: 'Live', title: 'eval() & Function()', desc: 'Covers JS/TS eval(), window.eval, dynamic Function(), and Python eval()/exec().', to: '/policies' },
      { cat: 'High (-15)', status: 'Live', title: 'Hardcoded credentials', desc: 'Flags camelCase and snake_case API keys, passwords, JWT secrets, and auth tokens.', to: '/policies' },
      { cat: 'High (-15)', status: 'Live', title: 'Disabled TLS checks', desc: 'Flags rejectUnauthorized: false, NODE_TLS_REJECT_UNAUTHORIZED=0, and verify=False.', to: '/policies' },
      { cat: 'Medium (-8)', status: 'On', title: 'DOM XSS sinks', desc: 'Flags innerHTML, outerHTML, insertAdjacentHTML, document.write, and dangerouslySetInnerHTML.', to: '/policies' },
    ],
  },
  {
    id: 'reliability',
    title: 'Reliability',
    url: 'console.vibeshield.app/reliability',
    subtitle: 'Runtime & resource safeguards',
    cards: [
      { cat: 'Ingestion', status: 'Live', title: '2-call tarball fetch', desc: 'Uses official GitHub tarball endpoint instead of per-blob calls (31x fewer API requests).', to: '/about' },
      { cat: 'Bounds', status: 'On', title: 'Zip-bomb ceiling', desc: '15 MB compressed download cap, 45 MB decompressed limit, 60 files / 1 MB source max.', to: '/about' },
      { cat: 'Cleanup', status: 'Live', title: 'Guaranteed tmp removal', desc: 'Every temporary scan directory is removed unconditionally inside finally blocks.', to: '/about' },
      { cat: 'Scoring', status: 'Live', title: 'Deterministic score', desc: 'Reproducible clamp(100 - 25C - 15H - 8M - 3L, 0, 100) — never says "100% secure".', to: '/dashboard' },
      { cat: 'Availability', status: 'On', title: 'Honest 503 states', desc: 'Never fakes scans if Semgrep CLI is missing or Gemini key is unavailable.', to: '/dashboard' },
      { cat: 'Export', status: 'Live', title: 'Executive PDF export', desc: 'Client-side jsPDF 4 report generator with findings, AI fixes, and disclaimer.', to: '/scans/demo' },
    ],
  },
  {
    id: 'ai',
    title: 'AI governance',
    url: 'console.vibeshield.app/ai-gateway',
    subtitle: 'Structured Gemini guardrails',
    cards: [
      { cat: 'Input', status: 'On', title: 'Redacted excerpts only', desc: 'Never transmits full files, repository contents, or raw detected credential values.', to: '/about' },
      { cat: 'Prompting', status: 'Live', title: 'Injection isolation', desc: 'System instructions treat code excerpts and repo names as untrusted data only.', to: '/about' },
      { cat: 'Validation', status: 'Live', title: 'Finding-ID allowlist', desc: 'Rejects any AI analysis object whose findingId was not produced by Semgrep.', to: '/policies' },
      { cat: 'Caching', status: 'On', title: 'DB-cached briefings', desc: 'Saves structured guidance on the Scan record to avoid redundant token spend.', to: '/scans/demo' },
      { cat: 'Resilience', status: 'Live', title: '503 retry & fallback', desc: 'Retries transient model spikes once and falls back cleanly to rule guidance.', to: '/scans/demo' },
      { cat: 'Zero match', status: 'On', title: 'Skip empty LLM calls', desc: 'Scans with 0 findings skip Gemini entirely and emit an honest reminder.', to: '/dashboard' },
    ],
  },
];

const USE_CASES = [
  {
    id: 'secrets',
    title: 'Catch leaked API keys before pushing',
    desc: 'Stop shipping AWS keys, GitHub tokens, Stripe live keys, or hardcoded database passwords generated during fast prototyping.',
    url: 'audit.vibeshield.app/secrets',
    appTitle: 'Secret Scan · config/env',
    badge: '2 FLAG MATCHES',
    badgeRisk: true,
    metrics: [
      { label: 'Files', value: '60' },
      { label: 'Secrets', value: '2' },
      { label: 'Score', value: '70/100' },
    ],
    rows: [
      { name: 'config/env/development.js:6', status: 'HIGH · REDACTED', risk: true },
      { name: 'config/env/test.js:6', status: 'HIGH · REDACTED', risk: true },
      { name: '.env.example (placeholder)', status: 'SUPPRESSED', risk: false },
    ],
    termFile: 'redactor.js // live filter',
    termLines: [
      'RAW:  zapApiKey: "••••••••••"',
      'MASK: zapApiKey: "[REDACTED]"',
      'RULE: vibeshield.secrets.hardcoded-api-key',
      'MAP:  CWE-798 -> Stored safely in DB',
    ],
  },
  {
    id: 'injection',
    title: 'Harden AI-generated backend routes',
    desc: 'Spot eval(), dynamic Function(), and shell-interpolated child_process calls introduced across Express, Node.js, and Python handlers.',
    url: 'audit.vibeshield.app/injection',
    appTitle: 'OWASP/NodeGoat · Routes',
    badge: '1 CRIT · 3 HIGH',
    badgeRisk: true,
    metrics: [
      { label: 'Critical', value: '1' },
      { label: 'High', value: '3' },
      { label: 'CWE', value: '78 / 95' },
    ],
    rows: [
      { name: 'Gruntfile.js:165 — exec()', status: 'CRITICAL -25', risk: true },
      { name: 'contributions.js:32 — eval()', status: 'HIGH -15', risk: true },
      { name: 'server/utils — spawn(shell:false)', status: 'SAFE PATTERN', risk: false },
    ],
    termFile: 'semgrep // AST match',
    termLines: [
      'MATCH: app/routes/contributions.js:32',
      'CODE:  const preTax = eval(req.body.preTax);',
      'FIX:   Number.parseFloat(req.body.preTax)',
      'MAP:   CWE-95 -> A03:2021 Injection',
    ],
  },
  {
    id: 'xss',
    title: 'Audit frontend DOM & React XSS sinks',
    desc: 'Catch direct innerHTML assignments, document.write, and unsanitized dangerouslySetInnerHTML props before deploying client bundles.',
    url: 'audit.vibeshield.app/frontend',
    appTitle: 'Client Audit · XSS Checks',
    badge: '2 MEDIUM',
    badgeRisk: false,
    metrics: [
      { label: 'JSX Files', value: '24' },
      { label: 'XSS Hits', value: '2' },
      { label: 'Penalty', value: '-16 pts' },
    ],
    rows: [
      { name: 'NotePreview.jsx:19 — raw HTML', status: 'MEDIUM -8', risk: true },
      { name: 'toast.js:9 — innerHTML', status: 'MEDIUM -8', risk: true },
      { name: 'Header.jsx — escaped JSX', status: 'NO MATCH', risk: false },
    ],
    termFile: 'gemini // remediation JSON',
    termLines: [
      'RULE: dangerously-set-inner-html',
      'FIX:  DOMPurify.sanitize(note.renderedHtml)',
      'PRIO: Medium',
      'NOTE: Verify static vs user markup',
    ],
  },
  {
    id: 'reports',
    title: 'Replace manual pre-deploy checklists',
    desc: 'Run one reproducible audit yielding a deterministic 0–100 score, interactive 3D threat radar, token-isolated history, and PDF export.',
    url: 'audit.vibeshield.app/reports',
    appTitle: 'Executive Audit Report',
    badge: 'PDF READY',
    badgeRisk: false,
    metrics: [
      { label: 'Format', value: 'PDF v4' },
      { label: 'Token', value: '256-bit' },
      { label: 'History', value: 'Private' },
    ],
    rows: [
      { name: 'Scorecard: 100 - 25C - 15H - 8M - 3L', status: 'VERIFIED', risk: false },
      { name: 'Redacted evidence table', status: 'INCLUDED', risk: false },
      { name: 'Disclaimer & scope limits', status: 'INCLUDED', risk: false },
    ],
    termFile: 'pdfExport.js // output',
    termLines: [
      'FILE:   vibeshield-owasp-nodegoat.pdf',
      'SIZE:   24.6 KB  (%PDF- valid)',
      'ACCESS: SHA-256 token hash only',
      'CLEAN:  0 temp files remaining',
    ],
  },
];

export function LandingPage() {
  const reducedMotion = useReducedMotion();
  const trackRef = useRef(null);

  // Scroll-scrubbed hero progress (0 = TODAY, 1 = WITH VIBESHIELD)
  const [heroProgress, setHeroProgress] = useState(0);
  const [scanning, setScanning] = useState(false);

  // Auto-playing "As built -> Audited" walkthrough (0 = as built, 1..5 = rows flipping)
  const [walkPhase, setWalkPhase] = useState(0);
  const [walkManual, setWalkManual] = useState(false);

  // Stacked Control Plane Deck
  const [activeDeckId, setActiveDeckId] = useState('controls');

  // Auto-cycling Use Case Accordion with progress bar & pause button
  const [ucIndex, setUcIndex] = useState(0);
  const [ucPaused, setUcPaused] = useState(false);
  const [ucProgress, setUcProgress] = useState(0);

  // 1. Scroll-scrub listener for sticky hero
  useEffect(() => {
    if (reducedMotion) {
      setHeroProgress(0.85);
      return undefined;
    }

    let rafId = null;
    const update = () => {
      rafId = null;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = -rect.top / scrollable;
      setHeroProgress(Math.max(0, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  // 2. Auto-playing row-by-row walkthrough animation (pauses if user clicks toggle)
  useEffect(() => {
    if (walkManual || reducedMotion) return undefined;
    const timer = window.setInterval(() => {
      setWalkPhase((prev) => (prev >= 6 ? 0 : prev + 1));
    }, 1150);
    return () => window.clearInterval(timer);
  }, [walkManual, reducedMotion]);

  // 3. Auto-cycling Use Case Accordion progress timer
  useEffect(() => {
    if (ucPaused || reducedMotion) return undefined;
    const stepMs = 80;
    const totalMs = 5600;
    const timer = window.setInterval(() => {
      setUcProgress((prev) => {
        const next = prev + (stepMs / totalMs) * 100;
        if (next >= 100) {
          setUcIndex((idx) => (idx + 1) % USE_CASES.length);
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [ucPaused, reducedMotion]);

  const activeDeck = DECK_VIEWS.find((d) => d.id === activeDeckId) || DECK_VIEWS[0];
  const ghostDecks = DECK_VIEWS.filter((d) => d.id !== activeDeckId);
  const activeUC = USE_CASES[ucIndex];
  const isAllSecured = walkPhase >= 5;
  const activeStageIdx = Math.min(4, Math.max(0, walkPhase - 1));

  function focusHeroScanner() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => document.getElementById('repo-url-hero')?.focus(), 450);
  }

  return (
    <MarketingLayout heroFlush>
      {/* SECTION 1: Sticky Scroll-Scrubbed 3D Isometric Cube Hero */}
      <div className="iso-hero-track" ref={trackRef}>
        <section className="iso-hero" aria-label="VibeShield hero">
          <div className="iso-hero-grid">
            <div className="iso-hero-copy">
              <h1 className="iso-hero-h1">
                <span className="tier-1">Build freely.</span>
                <span className="tier-2">Audit safely.</span>
                <span className="tier-3">Ship with proof.</span>
              </h1>

              <p className="iso-hero-sub">
                Teams build with any AI coding tool. VibeShield scans public GitHub repositories
                with Semgrep, redacts exposed secrets, and delivers structured Gemini remediation.
              </p>

              <div className="iso-hero-form-wrap">
                <ScanForm buttonLabel="Scan repo" onScanningChange={setScanning} />
              </div>

              <div className="iso-hero-cta">
                <Link to="/dashboard" className="btn btn-primary btn-lg">
                  Open console <ArrowRight size={15} />
                </Link>
                <Link to="/scans/demo" className="btn btn-secondary btn-lg">
                  Try demo report
                </Link>
              </div>
            </div>

            <div className="iso-hero-stage" aria-label="Interactive 3D security perimeter">
              <Suspense fallback={<SceneFallback label="Loading perimeter..." />}>
                <IsoCubeHero scrollProgress={heroProgress} scanning={scanning} />
              </Suspense>

              <div className="iso-callout tl">
                <strong>Secrets scan</strong>
                <span>Credentials</span>
              </div>
              <div className="iso-callout tr">
                <strong>Shell guard</strong>
                <span>Command exec</span>
              </div>
              <div className="iso-callout bl">
                <strong>TLS verify</strong>
                <span>Transport</span>
              </div>
              <div className="iso-callout br">
                <strong>AI review</strong>
                <span>Remediation</span>
              </div>
              <div className="iso-stage-caption">
                {scanning
                  ? 'Active scan · Locking rules'
                  : heroProgress > 0.72
                  ? 'All controls locked inside perimeter'
                  : 'Your secured perimeter'}
              </div>
            </div>
          </div>

          <div>
            <div className="iso-works-strip">
              <div className="works-with-row">
                <span>WORKS WITH</span>
                <span className="tool-pill"><Sparkles size={13} style={{ color: 'var(--ember)' }} /> Claude Code</span>
                <span className="tool-pill"><Terminal size={13} style={{ color: 'var(--text-primary)' }} /> Codex</span>
                <span className="tool-pill"><Code2 size={13} style={{ color: 'var(--emerald)' }} /> Cursor</span>
                <span className="tool-pill"><GitBranch size={13} style={{ color: 'var(--ice)' }} /> GitHub</span>
                <span style={{ color: 'var(--text-dim)' }}>and others</span>
              </div>
              <span className="iso-scroll-hint">
                {heroProgress < 0.85 ? 'Scroll to secure perimeter ↓' : 'Secured ✓'}
              </span>
            </div>

            <div style={{ maxWidth: 'var(--content-max)', margin: '0 auto', padding: '0 28px' }}>
              <div className="iso-progress-track">
                <div className="iso-progress-fill" style={{ width: `${heroProgress * 100}%` }} />
                <div className="iso-progress-thumb" style={{ left: `${heroProgress * 100}%` }} />
              </div>
            </div>
            <div className="iso-compare-rail" style={{ marginTop: 4 }}>
              <span>TODAY</span>
              <span>WITH VIBESHIELD</span>
            </div>
          </div>
        </section>
      </div>

      {/* SECTION 2: Auto-Playing Row-by-Row Walkthrough ("As built" -> "With VibeShield") */}
      <section className="iso-section">
        <div className="container">
          <div className="iso-split-2">
            <div>
              <h2 className="iso-h2">
                <span className="muted">Built in an afternoon.</span>
                <br />
                Audited by VibeShield.
              </h2>
              <p className="iso-lead">
                VibeShield scans each repository, flags risky patterns deterministically, and turns
                raw findings into redacted, actionable fixes before launch.
              </p>

              <div className="toggle-row" role="tablist" aria-label="Walkthrough state">
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isAllSecured}
                  className={`toggle-btn ${!isAllSecured ? 'active' : ''}`}
                  onClick={() => {
                    setWalkManual(true);
                    setWalkPhase(0);
                  }}
                >
                  As built
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isAllSecured}
                  className={`toggle-btn ${isAllSecured ? 'active emerald' : ''}`}
                  onClick={() => {
                    setWalkManual(true);
                    setWalkPhase(5);
                  }}
                >
                  With VibeShield
                </button>
              </div>

              <div>
                <Link to="/scans/demo" className="iso-link-emerald">
                  See how VibeShield does it →
                </Link>
              </div>
            </div>

            <div className="iso-window">
              <div className="iso-window-bar">
                <span className="iso-dots"><span /><span /><span /></span>
                <span className={`url-pill ${isAllSecured ? 'safe' : 'risk'}`}>
                  <Lock size={10} />
                  {isAllSecured ? 'vibeshield.app/scans/demo' : 'vendor-portal-7f3a.public.app'}
                </span>
                <span
                  className="mono"
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    color: isAllSecured ? 'var(--emerald)' : 'var(--ember)',
                  }}
                >
                  {isAllSecured ? 'ON VIBESHIELD' : 'AS BUILT'}
                </span>
              </div>

              <div className="compare-body">
                <div className="compare-mock-wrap">
                  <div className={`compare-mock-inner ${walkPhase >= 2 ? 'blurred' : ''}`}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <strong style={{ fontFamily: 'var(--font-display)', fontSize: 13.5 }}>Vendor portal</strong>
                      <span className="badge badge-high">Open to anyone</span>
                    </div>
                    <div className="meta-label" style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr 1fr', marginTop: 4 }}>
                      <span>Vendor</span><span>Contract</span><span>Secret</span>
                    </div>
                    {[0.72, 0.56, 0.82, 0.64].map((w, i) => (
                      <div key={i} className="mock-table-row">
                        <div className="mock-bar" style={{ width: `${w * 100}%` }} />
                        <div className="mock-bar" style={{ width: '65%' }} />
                        <div className="mock-bar risk" style={{ width: `${w * 90}%` }} />
                      </div>
                    ))}
                  </div>

                  <div className={`compare-lock-overlay ${walkPhase >= 2 ? '' : 'hidden'}`}>
                    <Lock size={18} style={{ color: 'var(--emerald)' }} />
                    <strong style={{ fontFamily: 'var(--font-display)', fontSize: 13.5 }}>Vendor portal</strong>
                    <span className="lock-pill">Protected by VibeShield</span>
                  </div>
                </div>

                <div className="compare-rows">
                  {WALKTHROUGH_ROWS.map((row, idx) => {
                    const resolved = walkPhase > idx;
                    return (
                      <div key={row.key} className={`compare-row ${resolved ? 'safe' : 'risk'}`}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                          {resolved ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                          {row.key}
                        </span>
                        <span style={{ color: resolved ? 'var(--text-primary)' : '#f0a184', fontFamily: 'var(--font-sans)', fontSize: 12 }}>
                          {resolved ? row.safe : row.risk}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="iso-stage-foot-wrap">
                <div
                  className="iso-stage-progress"
                  style={{ width: `${Math.min(100, (walkPhase / 5) * 100)}%` }}
                />
                <div className="iso-stage-foot" style={{ borderTop: 'none' }}>
                  <span>VIBESHIELD PIPELINE</span>
                  {PIPELINE_STAGES.map((st, idx) => (
                    <span key={st} className={`stage-step ${walkPhase > 0 && idx <= activeStageIdx ? 'active' : ''}`}>
                      <span className="stage-dot" />
                      {st}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Stacked Control Plane Deck with Signature Crisp White Front Window */}
      <section className="iso-section">
        <div className="container">
          <div className="iso-split-2">
            <div>
              <h2 className="iso-h2">
                Your control plane
                <br />
                for every audit.
              </h2>
              <ul className="iso-check-list">
                <li><Check size={16} /> Granular checks for secrets, injection, XSS & TLS.</li>
                <li><Check size={16} /> Every finding redacted before DB storage or AI call.</li>
                <li><Check size={16} /> Grounded Gemini remediation locked to Semgrep IDs.</li>
              </ul>

              <Link to="/policies" className="iso-link-emerald">
                See the security model →
              </Link>
            </div>

            <div className="deck-wrap" style={{ paddingTop: 68 }}>
              {ghostDecks.slice(0, 3).map((ghost, i) => (
                <button
                  key={ghost.id}
                  type="button"
                  className="deck-ghost"
                  style={{
                    top: i * 22,
                    left: (3 - i) * 16,
                    right: (3 - i) * 16,
                    opacity: 0.48 + i * 0.16,
                    borderBottom: 'none',
                  }}
                  onClick={() => setActiveDeckId(ghost.id)}
                  aria-label={`Switch to ${ghost.title} control window`}
                >
                  ••• &nbsp; {ghost.title}
                </button>
              ))}

              <div className="iso-window" style={{ position: 'relative', zIndex: 4 }}>
                <div className="iso-window-bar">
                  <span className="iso-dots"><span /><span /><span /></span>
                  <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{activeDeck.title}</span>
                  <span className="mono" style={{ fontSize: 10 }}>{activeDeck.url}</span>
                </div>
                <div className="deck-white-body">
                  <div className="deck-white-head">
                    <span>{activeDeck.subtitle}</span>
                    <span className="mono" style={{ fontSize: 10, color: '#6b766e' }}>
                      Click ghost tabs behind to switch
                    </span>
                  </div>
                  <div className="deck-white-grid">
                    {activeDeck.cards.map((c) => (
                      <div key={c.title} className="deck-ctrl-card">
                        <div className="deck-ctrl-top">
                          <span className="deck-ctrl-cat">{c.cat}</span>
                          <span className="deck-live-pill">• {c.status}</span>
                        </div>
                        <div className="deck-ctrl-title">{c.title}</div>
                        <p className="deck-ctrl-desc">{c.desc}</p>
                        <Link to={c.to} className="deck-ctrl-link">
                          Open →
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Auto-Cycling Split Showcase with White App + Dark Terminal Source */}
      <section className="iso-section">
        <div className="container">
          <h2 className="iso-h2" style={{ marginBottom: 40 }}>
            What teams catch first with VibeShield.
          </h2>

          <div className="uc-section-grid">
            <div className="iso-window">
              <div className="iso-window-bar">
                <span className="iso-dots"><span /><span /><span /></span>
                <span>{activeUC.url}</span>
                <span />
              </div>

              <div className="uc-split-body">
                <div className="uc-app-pane">
                  <div className="uc-app-header">
                    <span>{activeUC.appTitle}</span>
                    <span className={activeUC.badgeRisk ? 'uc-tag-risk' : 'uc-tag-ok'}>
                      {activeUC.badge}
                    </span>
                  </div>
                  <div className="uc-metric-strip">
                    {activeUC.metrics.map((m) => (
                      <div key={m.label} className="uc-metric">
                        <span>{m.label}</span>
                        <strong>{m.value}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="uc-row-list">
                    {activeUC.rows.map((r) => (
                      <div key={r.name} className="uc-row">
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '64%' }}>
                          {r.name}
                        </span>
                        <span className={r.risk ? 'uc-tag-risk' : 'uc-tag-ok'}>{r.status}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="uc-terminal-pane">
                  <div className="uc-term-top">
                    <span>{activeUC.termFile}</span>
                    <span>• Live read</span>
                  </div>
                  {activeUC.termLines.map((line, i) => (
                    <div key={i} className={i === 1 ? 'uc-term-highlight' : ''}>
                      {line}
                    </div>
                  ))}
                  <div style={{ marginTop: 'auto', fontSize: 9, color: '#4cc38a', opacity: 0.75 }}>
                    Deterministic Semgrep match · Redacted before AI analysis
                  </div>
                </div>
              </div>
            </div>

            <div className="accordion-list" role="tablist" aria-label="Use cases">
              {USE_CASES.map((uc, idx) => {
                const active = ucIndex === idx;
                return (
                  <div key={uc.id} className="accordion-item">
                    {active && !ucPaused && !reducedMotion && (
                      <div className="accordion-progress" style={{ width: `${ucProgress}%` }} />
                    )}
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`accordion-btn ${active ? 'active' : ''}`}
                      onClick={() => {
                        setUcIndex(idx);
                        setUcProgress(0);
                      }}
                    >
                      <span className="accordion-title">{uc.title}</span>
                    </button>
                    {active && <div className="accordion-desc">{uc.desc}</div>}
                  </div>
                );
              })}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <Link to="/about" className="iso-link-emerald">
                  Inspect full scanning architecture →
                </Link>
                <button
                  type="button"
                  className="pause-circle-btn"
                  onClick={() => setUcPaused((p) => !p)}
                  aria-label={ucPaused ? 'Play showcase rotation' : 'Pause showcase rotation'}
                >
                  {ucPaused ? <Play size={13} /> : <Pause size={13} />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Signature Light Rounded Off-White Contrast Band */}
      <section className="iso-light-band">
        <div className="container">
          <div className="light-cards-grid">
            <div className="light-card">
              <h3>See your repository audited by VibeShield.</h3>
              <p>
                Submit any public GitHub URL for deterministic Semgrep static analysis, secret
                redaction, and structured Gemini remediation.
              </p>
              <button type="button" className="btn btn-dark btn-lg" onClick={focusHeroScanner}>
                Scan a repository →
              </button>
            </div>

            <div className="light-card">
              <h3>Map vulnerabilities in our interactive demo.</h3>
              <p>
                Explore our labeled fictional sample report with the 3D threat radar, severity
                filters, sample AI guidance, and PDF export — zero setup required.
              </p>
              <Link to="/scans/demo" className="btn btn-light-outline btn-lg">
                Open demo report →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </MarketingLayout>
  );
}
