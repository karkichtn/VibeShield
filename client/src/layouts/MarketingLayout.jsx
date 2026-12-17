import { ExternalLink, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';

export function MarketingLayout({ children, heroFlush = false }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="marketing-shell">
      <header className="marketing-header">
        <div className="marketing-header-inner">
          <BrandLogo to="/" />

          <nav className={`marketing-nav ${menuOpen ? 'mobile-open' : ''}`} aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              Product
            </NavLink>
            <NavLink to="/policies" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              Security
            </NavLink>
            <NavLink to="/history" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              History
            </NavLink>
            <NavLink to="/about" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              Architecture
            </NavLink>
          </nav>

          <div className="marketing-actions">
            <Link to="/scans/demo" className="btn btn-secondary btn-sm btn-desktop-only">
              Try demo
            </Link>
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              Open console
            </Link>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>
      </header>

      <main className={`marketing-main ${heroFlush ? 'hero-flush' : ''}`}>{children}</main>

      <footer className="marketing-footer">
        <div className="container">
          <div className="footer-grid">
            <BrandLogo to="/" />

            <div className="footer-links-inline">
              <Link to="/dashboard">Console</Link>
              <Link to="/policies">Policies</Link>
              <Link to="/history">History</Link>
              <Link to="/scans/demo">Demo report</Link>
              <Link to="/about">Architecture</Link>
              <a href="https://github.com/semgrep/semgrep" target="_blank" rel="noreferrer">
                Semgrep <ExternalLink size={11} />
              </a>
              <a href="https://isomorph.ai/" target="_blank" rel="noreferrer">
                Inspiration <ExternalLink size={11} />
              </a>
            </div>
          </div>

          <div className="footer-bottom">
            <span>VibeShield is an independent open-source-inspired security auditor, not affiliated with Isomorph.</span>
            <span>Build with AI. Scan before you ship. · Static analysis ≠ penetration test.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
