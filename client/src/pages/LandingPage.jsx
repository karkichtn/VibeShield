import { ArrowRight, Check, CheckCircle2, Code2, GitBranch, Lock, ShieldCheck, Sparkles, Terminal, XCircle } from 'lucide-react';
import { lazy, Suspense, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { ScanForm } from '../components/ScanForm';
import { SceneFallback } from '../components/three/SceneCanvas';
import { MarketingLayout } from '../layouts/MarketingLayout';

const IsoCubeHero = lazy(() => import('../components/three/IsoCubeHero'));

const COMPARISON_ROWS = [
  { key: 'SECRETS', risk: 'API keys & passwords in code', safe: 'Masked & flagged before storage' },
  { key: 'SHELL EXEC', risk: 'execSync() string interpolation', safe: 'spawn(args, shell: false) fix' },
  { key: 'DOM / XSS', risk: 'Unescaped innerHTML / JSX', safe: 'DOMPurify guidance attached' },
  { key: 'TRANSPORT', risk: 'rejectUnauthorized: false', safe: 'CA bundle / TLS check enforced' },
  { key: 'AI REVIEW', risk: 'Unbounded LLM guesses bugs', safe: 'Schema-locked to Semgrep IDs' },
];

const CONTROL_DECK = [
  {
    id: 'security',
    tab: 'Security',
    url: 'console.vibeshield.app/policies',
    title: '14 original Semgrep rules enforced on every scan.',
    points: [
      'AWS access keys, secret assignments, PEM private keys, API tokens, passwords',
      'JS & Python eval(), dynamic Function(), innerHTML, dangerouslySetInnerHTML',
      'Unsafe child_process shell usage and disabled TLS certificate validation',
    ],
    snippet: 'RULE // vibeshield.node.unsafe-child-process  [CRITICAL -25]\nCWE-78  ·  OWASP A03:2021 Injection',
  },
  {
    id: 'secrets',
    tab: 'Secrets',
    url: 'console.vibeshield.app/redaction',
    title: 'Raw credentials never leave memory or reach Gemini.',
    points: [
      'Deterministic masking runs before MongoDB write and API response',
      'Obvious documentation placeholders (YOUR_PASSWORD_HERE, EXAMPLE) suppressed',
      'PEM key bodies, JWTs, Bearer tokens, and DB URI passwords stripped automatically',
    ],
    snippet: 'BEFORE: const awsKey = "AKIA••••••••••••"\nAFTER:  const awsKey = "AKIA***[REDACTED]"',
  },
  {
    id: 'reliability',
    tab: 'Reliability',
    url: 'console.vibeshield.app/pipeline',
    title: 'Isolated execution with strict resource ceilings.',
    points: [
      'Streams GitHub branch tarball in 2 API calls (15 MB compressed cap)',
      'Blocks symlinks, hardlinks, binaries, lockfiles, and path traversal',
      'Temporary directories unconditionally deleted in finally; 60s timeout',
    ],
    snippet: 'LIMITS // 60 files max · 128 KB/file · 1 MB source · shell: false',
  },
  {
    id: 'ai',
    tab: 'AI governance',
    url: 'console.vibeshield.app/ai-gateway',
    title: 'AI explains scanner findings — never invents them.',
    points: [
      'Official @google/genai SDK with strict JSON responseJsonSchema',
      'Server strips any findingId not produced by Semgrep',
      'Graceful 503/429 fallback keeps deterministic rule guidance visible',
    ],
    snippet: 'MODEL // gemini-3.5-flash-lite · temperature: 0.2 · redacted input only',
  },
];

const USE_CASES = [
  {
    id: 'leaks',
    title: 'Catch leaked API keys before pushing',
    desc: 'Stop accidentally shipping AWS keys, GitHub tokens, Stripe live keys, or database passwords created during rapid prototyping.',
    url: 'audit.vibeshield.app/secrets',
    code: 'config/env/development.js:6\nzapApiKey: "[REDACTED]"  // flagged HIGH (-15 pts)',
  },
  {
    id: 'routes',
    title: 'Harden AI-generated backend routes',
    desc: 'Spot eval(), dynamic Function(), and shell-interpolated child_process calls introduced by coding agents across Express, Node, and Python APIs.',
    url: 'audit.vibeshield.app/injection',
    code: 'app/routes/contributions.js:32\nconst preTax = eval(req.body.preTax);  // CWE-95 HIGH',
  },
  {
    id: 'checklists',
    title: 'Replace manual pre-deploy security checklists',
    desc: 'Run one deterministic audit producing a reproducible 0–100 score, interactive threat map, and exportable PDF audit report.',
    url: 'audit.vibeshield.app/reports',
    code: 'SCORE = clamp(100 - 25C - 15H - 8M - 3L, 0, 100)\nEXPORT // PDF report with redacted evidence & disclaimer',
  },
  {
    id: 'explain',
    title: 'Explain vulnerabilities to any builder',
    desc: 'Turn dense static-analysis alerts into plain-English risk impact, prioritized fix steps, and safe illustrative code snippets via Gemini.',
    url: 'audit.vibeshield.app/remediate',
    code: 'PRIORITY: Immediate\nSTEP 1: Replace exec() with execFile(bin, args, { shell: false })',
  },
];

export function LandingPage() {
  const [scanning, setScanning] = useState(false);
  const [compareMode, setCompareMode] = useState('risk'); // 'risk' | 'safe'
  const [deckId, setDeckId] = useState('security');
  const [useCaseId, setUseCaseId] = useState('leaks');
  const heroInputRef = useRef(null);

  const activeDeck = CONTROL_DECK.find((d) => d.id === deckId) || CONTROL_DECK[0];
  const activeUseCase = USE_CASES.find((u) => u.id === useCaseId) || USE_CASES[0];

  function focusHeroScanner() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      const el = document.getElementById('repo-url-hero');
      if (el) el.focus();
    }, 450);
  }

  return (
    <MarketingLayout heroFlush>
      {/* SECTION 1: Minimalist Obsidian Hero + Isometric 3D Cube Platform */}
      <section className="iso-hero" ref={heroInputRef} aria-label="VibeShield hero">
        <div className="iso-hero-grid">
          <div className="iso-hero-copy animate-in">
            <h1 className="iso-hero-h1">
              <span className="tier-1">Build freely.</span>
              <span className="tier-2">Audit safely.</span>
              <span className="tier-3">Ship with proof.</span>
            </h1>

            <p className="iso-hero-sub">
              Teams build with any AI coding tool. VibeShield scans public GitHub repositories with
              Semgrep, redacts exposed secrets, and delivers structured Gemini remediation.
            </p>

            <div className="iso-hero-form-wrap">
              <ScanForm
                buttonLabel="Scan repo"
                onScanningChange={setScanning}
              />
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
              <IsoCubeHero scanning={scanning} />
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
              {scanning ? 'Active scan · Locking rules' : 'Your secured perimeter'}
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
          </div>
          <div className="iso-compare-rail">
            <span>TODAY</span>
            <span>WITH VIBESHIELD</span>
          </div>
        </div>
      </section>

      {/* SECTION 2: Interactive "As built" vs "With VibeShield" Split Showcase */}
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
                VibeShield inspects every supported source and configuration file, flags risky
                patterns deterministically, and turns findings into concrete fixes before deployment.
              </p>

              <div className="toggle-row" role="tablist" aria-label="Compare before and after VibeShield">
                <button
                  type="button"
                  role="tab"
                  aria-selected={compareMode === 'risk'}
                  className={`toggle-btn ${compareMode === 'risk' ? 'active' : ''}`}
                  onClick={() => setCompareMode('risk')}
                >
                  As built
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={compareMode === 'safe'}
                  className={`toggle-btn ${compareMode === 'safe' ? 'active emerald' : ''}`}
                  onClick={() => setCompareMode('safe')}
                >
                  With VibeShield
                </button>
              </div>

              <div>
                <Link to="/scans/demo" className="iso-link-emerald">
                  Inspect the interactive sample report →
                </Link>
              </div>
            </div>

            <div className="iso-window">
              <div className="iso-window-bar">
                <span className="iso-dots"><span /><span /><span /></span>
                <span>
                  {compareMode === 'risk'
                    ? 'vendor-portal-unscanned.github.io'
                    : 'vibeshield.app/scans/demo'}
                </span>
                <Badge variant={compareMode === 'risk' ? 'high' : 'safe'}>
                  {compareMode === 'risk' ? 'As built' : 'Audited'}
                </Badge>
              </div>

              <div className="compare-body">
                <div className="compare-mock-app">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <strong style={{ fontFamily: 'var(--font-display)', fontSize: 14 }}>Vendor portal</strong>
                    <Badge variant={compareMode === 'risk' ? 'critical' : 'safe'}>
                      {compareMode === 'risk' ? 'Unchecked' : '5 Checks Mapped'}
                    </Badge>
                  </div>
                  <div className="code-block" style={{ fontSize: 11 }}>
                    {compareMode === 'risk'
                      ? '// Pre-audit snapshot\nconst key = "sk_live_••••";\nexecSync(`cmd ${input}`);\nagent({ rejectUnauthorized: false });'
                      : '// Post-audit guidance\nconst key = process.env.API_KEY;\nspawn(bin, [safeArg], { shell: false });\nhttps.request(url); // TLS verified'}
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    {compareMode === 'risk'
                      ? 'EST. SCORE: 21 / 100 · HIGH RISK'
                      : 'ACTIONABLE FIXES · REDACTED EVIDENCE'}
                  </div>
                </div>

                <div className="compare-rows">
                  {COMPARISON_ROWS.map((row) => (
                    <div
                      key={row.key}
                      className={`compare-row ${compareMode === 'risk' ? 'risk' : 'safe'}`}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                        {compareMode === 'risk' ? <XCircle size={13} /> : <CheckCircle2 size={13} />}
                        {row.key}
                      </span>
                      <span style={{ textAlign: 'right', color: 'var(--text-primary)', fontFamily: 'var(--font-sans)', fontSize: 12 }}>
                        {compareMode === 'risk' ? row.risk : row.safe}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="iso-stage-foot">
                <span>1. TARBALL FETCH</span>
                <span>→</span>
                <span>2. ISOLATE</span>
                <span>→</span>
                <span>3. SEMGREP</span>
                <span>→</span>
                <span>4. REDACT</span>
                <span>→</span>
                <span>5. GEMINI FIX</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Stacked Control Plane Deck */}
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
                <li><Check size={16} /> Deterministic rules for secrets, injection, XSS & TLS.</li>
                <li><Check size={16} /> Credentials masked automatically before persistence.</li>
                <li><Check size={16} /> Structured Gemini remediation grounded in real findings.</li>
              </ul>

              <Link to="/policies" className="iso-link-emerald">
                Explore the security policy registry →
              </Link>
            </div>

            <div>
              <div className="deck-tabs" role="tablist" aria-label="Control plane modules">
                {CONTROL_DECK.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={deckId === item.id}
                    className={`chip ${deckId === item.id ? 'active' : ''}`}
                    onClick={() => setDeckId(item.id)}
                  >
                    {item.tab}
                  </button>
                ))}
              </div>

              <div className="deck-wrap">
                <div className="deck-ghost g1" aria-hidden="true">••• &nbsp; AI governance · Reliability</div>
                <div className="deck-ghost g2" aria-hidden="true">••• &nbsp; Secrets · Security model</div>
                <div className="iso-window" style={{ position: 'relative', zIndex: 3 }}>
                  <div className="iso-window-bar">
                    <span className="iso-dots"><span /><span /><span /></span>
                    <span>{activeDeck.url}</span>
                    <Badge variant="safe">Active</Badge>
                  </div>
                  <div className="deck-active-body">
                    <div className="kicker">{activeDeck.tab}</div>
                    <h3 style={{ fontSize: 21, fontWeight: 500, letterSpacing: '-0.02em' }}>
                      {activeDeck.title}
                    </h3>
                    <ul className="iso-check-list" style={{ marginTop: 4 }}>
                      {activeDeck.points.map((pt, idx) => (
                        <li key={idx} style={{ fontSize: 13.5 }}><Lock size={13} /> {pt}</li>
                      ))}
                    </ul>
                    <pre className="code-block" style={{ marginTop: 'auto', fontSize: 11.5 }}>
                      {activeDeck.snippet}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Interactive Use-Case Accordion */}
      <section className="iso-section">
        <div className="container">
          <h2 className="iso-h2" style={{ marginBottom: 42 }}>
            What teams catch first with VibeShield.
          </h2>

          <div className="iso-split-2" style={{ alignItems: 'start' }}>
            <div className="iso-window">
              <div className="iso-window-bar">
                <span className="iso-dots"><span /><span /><span /></span>
                <span>{activeUseCase.url}</span>
                <ShieldCheck size={13} style={{ color: 'var(--emerald)' }} />
              </div>
              <div className="deck-active-body" style={{ minHeight: 290, justifyContent: 'center' }}>
                <div className="kicker">Illustrative preview</div>
                <h3 style={{ fontSize: 22, fontWeight: 500 }}>{activeUseCase.title}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{activeUseCase.desc}</p>
                <pre className="code-block" style={{ fontSize: 12 }}>
                  {activeUseCase.code}
                </pre>
              </div>
            </div>

            <div className="accordion-list" role="tablist" aria-label="Security use cases">
              {USE_CASES.map((uc) => {
                const active = useCaseId === uc.id;
                return (
                  <div key={uc.id} className="accordion-item">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`accordion-btn ${active ? 'active' : ''}`}
                      onClick={() => setUseCaseId(uc.id)}
                    >
                      <span className="accordion-title">{uc.title}</span>
                    </button>
                    {active && <div className="accordion-desc">{uc.desc}</div>}
                  </div>
                );
              })}
              <Link to="/about" className="iso-link-emerald">
                Inspect full scanning architecture →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Signature Light Off-White Dual-Action Band */}
      <section className="iso-light-band">
        <div className="container">
          <div className="light-cards-grid">
            <div className="light-card">
              <h3>See your repository audited by VibeShield.</h3>
              <p>
                Paste any public GitHub URL to run deterministic Semgrep static analysis, secret
                redaction, and Gemini remediation in seconds.
              </p>
              <button type="button" className="btn btn-dark btn-lg" onClick={focusHeroScanner}>
                Scan a repository →
              </button>
            </div>

            <div className="light-card">
              <h3>Explore the interactive audit demo.</h3>
              <p>
                Inspect our labeled fictional sample report complete with 3D threat radar, filtering,
                remediation steps, and PDF export — no repo needed.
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
