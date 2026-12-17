import { ExternalLink, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';

export function MarketingLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="marketing-shell">
      <header className="marketing-header">
        <div className="marketing-header-inner">
          <BrandLogo to="/" />

          <nav className={`marketing-nav ${menuOpen ? 'mobile-open' : ''}`} aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              Overview
            </NavLink>
            <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              Dashboard
            </NavLink>
            <NavLink to="/history" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              Scan History
            </NavLink>
            <NavLink to="/about" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              About
            </NavLink>
          </nav>

          <div className="marketing-actions">
            <Link to="/scans/demo" className="btn btn-secondary btn-sm btn-desktop-only">
              View Sample Report
            </Link>
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              Open Console
            </Link>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </header>

      <main className="marketing-main">{children}</main>

      <footer className="marketing-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <BrandLogo to="/" />
              <p style={{ color: 'var(--text-muted)', fontSize: 13.5, marginTop: 12, maxWidth: 320 }}>
                Build with AI. Scan before you ship. Deterministic Semgrep static analysis paired with
                structured Gemini remediation guidance.
              </p>
            </div>
            <div className="footer-col">
              <h4>Platform</h4>
              <div className="footer-links">
                <Link to="/dashboard">Dashboard</Link>
                <Link to="/history">Scan History</Link>
                <Link to="/scans/demo">Sample Demo Report</Link>
                <Link to="/about">About VibeShield</Link>
              </div>
            </div>
            <div className="footer-col">
              <h4>Open Source</h4>
              <div className="footer-links">
                <a href="https://github.com/semgrep/semgrep" target="_blank" rel="noreferrer">
                  Semgrep (LGPL 2.1) <ExternalLink size={12} />
                </a>
                <a
                  href="https://github.com/GenAI-Security-Project/GenAI-LLM-Top10"
                  target="_blank"
                  rel="noreferrer"
                >
                  OWASP GenAI Top 10 <ExternalLink size={12} />
                </a>
              </div>
            </div>
            <div className="footer-col">
              <h4>Inspiration</h4>
              <div className="footer-links">
                <a href="https://isomorph.ai/" target="_blank" rel="noreferrer">
                  Isomorph <ExternalLink size={12} />
                </a>
                <a
                  href="https://entrepreneur.economictimes.indiatimes.com/news/funding/isomorph-raises-3-5-million-in-seed-funding-round-led-by-rtp-global/136407601"
                  target="_blank"
                  rel="noreferrer"
                >
                  Seed Funding Article <ExternalLink size={12} />
                </a>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <span>VibeShield is an independent open-source-inspired implementation, not affiliated with Isomorph.</span>
            <span>Static analysis ≠ penetration test. Always review critical findings manually.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
