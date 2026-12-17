import {
  Crosshair,
  FileCheck2,
  History,
  Home,
  Info,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { ScanForm } from '../components/ScanForm';

export function DashboardLayout({ title, crumb = 'Control Plane', health, children, onScanCreated }) {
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

        <div className="sidebar-section-label">Control Plane</div>
        <nav className="sidebar-nav">
          <NavLink
            to="/dashboard"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="sidebar-link-main">
              <LayoutDashboard size={15} />
              Overview
            </span>
          </NavLink>
          <NavLink
            to="/history"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="sidebar-link-main">
              <History size={15} />
              Scan History
            </span>
          </NavLink>
          <NavLink
            to="/policies"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="sidebar-link-main">
              <ShieldCheck size={15} />
              Policies & Rules
            </span>
          </NavLink>
          <NavLink
            to="/scans/demo"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="sidebar-link-main">
              <FileCheck2 size={15} />
              Demo Report
            </span>
          </NavLink>
        </nav>

        <div className="sidebar-section-label">Platform</div>
        <nav className="sidebar-nav">
          <NavLink
            to="/about"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="sidebar-link-main">
              <Info size={15} />
              Architecture
            </span>
          </NavLink>
          <Link to="/" className="sidebar-link" onClick={() => setSidebarOpen(false)}>
            <span className="sidebar-link-main">
              <Home size={15} />
              Landing Page
            </span>
          </Link>
        </nav>

        <div className="sidebar-footer">
          <div className="system-status-card" aria-label="Backend engine status">
            <div className="status-card-head">
              <span>Engine Status</span>
              <span style={{ color: health && dbOk && semgrepOk ? 'var(--emerald)' : 'var(--medium)' }}>
                {health ? 'LIVE' : 'WAIT'}
              </span>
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
                {health ? (aiOk ? 'READY' : 'NO KEY') : 'UNKNOWN'}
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
              <Menu size={17} />
            </button>
            <span className="topbar-crumb">{crumb} /</span>
            <div className="topbar-title">{title}</div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setQuickScanOpen(true)}
            >
              <Crosshair size={13} />
              Quick Scan
            </button>
          </div>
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
                <span className="kicker">New Repository Audit</span>
                <h2 id="quick-scan-title" className="card-title" style={{ fontSize: 19, marginTop: 6 }}>
                  Scan a public GitHub repository
                </h2>
                <p className="card-subtitle">
                  Isolated Semgrep static analysis without executing repository code.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setQuickScanOpen(false)}
                aria-label="Close modal"
              >
                <X size={17} />
              </button>
            </div>
            <ScanForm
              compact
              inputId="repo-url-modal"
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
