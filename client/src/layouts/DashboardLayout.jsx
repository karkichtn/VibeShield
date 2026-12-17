import {
  FileCheck2,
  History,
  Home,
  Info,
  LayoutDashboard,
  Menu,
  Plus,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { ScanForm } from '../components/ScanForm';

export function DashboardLayout({ title, health, children, onScanCreated }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickScanOpen, setQuickScanOpen] = useState(false);

  const semgrepOk = Boolean(health?.semgrep?.available);
  const dbOk = Boolean(health?.database?.connected);
  const aiOk = Boolean(health?.ai?.configured);

  return (
    <div className="dashboard-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Sidebar navigation">
        <div className="sidebar-brand">
          <BrandLogo to="/" showSub />
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="sidebar-nav">
          <NavLink
            to="/dashboard"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <LayoutDashboard size={17} />
            Dashboard
          </NavLink>
          <NavLink
            to="/history"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <History size={17} />
            Scan History
          </NavLink>
          <NavLink
            to="/scans/demo"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <FileCheck2 size={17} />
            Demo Report
          </NavLink>
        </nav>

        <div className="sidebar-section-label" style={{ marginTop: 14 }}>Resources</div>
        <nav className="sidebar-nav">
          <NavLink
            to="/about"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <Info size={17} />
            About & Methodology
          </NavLink>
          <Link to="/" className="sidebar-link" onClick={() => setSidebarOpen(false)}>
            <Home size={17} />
            Landing Page
          </Link>
        </nav>

        <div className="sidebar-footer">
          <div className="system-status-card" aria-label="Backend engine status">
            <div style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', fontWeight: 600 }}>
              Engine Status
            </div>
            <div className="status-row">
              <span>API & MongoDB</span>
              <span className="status-indicator">
                <span className={`status-dot ${health ? (dbOk ? 'ok' : 'warn') : 'err'}`} />
                {health ? (dbOk ? 'ONLINE' : 'NO DB') : 'OFFLINE'}
              </span>
            </div>
            <div className="status-row">
              <span>Semgrep CLI</span>
              <span className="status-indicator">
                <span className={`status-dot ${health ? (semgrepOk ? 'ok' : 'warn') : 'err'}`} />
                {health ? (semgrepOk ? 'READY' : 'MISSING') : 'UNKNOWN'}
              </span>
            </div>
            <div className="status-row">
              <span>Gemini AI</span>
              <span className="status-indicator">
                <span className={`status-dot ${health ? (aiOk ? 'ok' : 'warn') : 'err'}`} />
                {health ? (aiOk ? 'CONFIGURED' : 'NO KEY') : 'UNKNOWN'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      <div className="dashboard-content">
        <header className="dashboard-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar navigation"
            >
              <Menu size={18} />
            </button>
            <div className="topbar-title">{title}</div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setQuickScanOpen(true)}
          >
            <Plus size={15} />
            Quick Scan
          </button>
        </header>

        <main className="dashboard-main">{children}</main>
      </div>

      {quickScanOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-scan-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickScanOpen(false);
          }}
        >
          <div className="modal-panel">
            <div className="card-header">
              <div>
                <h2 id="quick-scan-title" className="card-title" style={{ fontSize: 18 }}>
                  Start a Repository Security Scan
                </h2>
                <p className="card-subtitle">
                  Submit a public GitHub repository to run VibeShield’s local Semgrep rules.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setQuickScanOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <ScanForm
              compact
              onSuccess={(res) => {
                setQuickScanOpen(false);
                if (onScanCreated) onScanCreated(res);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
