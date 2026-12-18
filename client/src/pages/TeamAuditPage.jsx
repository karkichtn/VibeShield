import { LogOut, RefreshCw, ShieldOff, UserCheck, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../components/Badge';
import { SsoStatusCard } from '../components/runtime/SsoStatusCard';
import { WorkspaceAuthGate } from '../components/WorkspaceAuthGate';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';

export function TeamAuditPage() {
  const { user, logout } = useAuth();
  const [health, setHealth] = useState(null);
  const [members, setMembers] = useState([]);
  const [events, setEvents] = useState([]);
  const [actionFilter, setActionFilter] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';
  const canViewAudit = user && (user.role === 'admin' || user.role === 'reviewer');

  const loadData = useCallback(async () => {
    if (!canViewAudit) return;
    try {
      const [mRes, aRes] = await Promise.all([api.listMembers(), api.listAudit(actionFilter)]);
      setMembers(mRes.members || []);
      setEvents(aRes.events || []);
    } catch (err) {
      setError(err.message);
    }
  }, [canViewAudit, actionFilter]);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRole = async (id, role) => {
    setError('');
    setFeedback('');
    try {
      await api.updateMemberRole(id, role);
      setFeedback('Updated member role.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRevoke = async (m) => {
    setError('');
    setFeedback('');
    try {
      const res = await api.revokeMember(m.id);
      setFeedback(`Offboarded ${m.email} — instantly revoked ${res.sessionsRevoked} active session(s).`);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRestore = async (m) => {
    setError('');
    setFeedback('');
    try {
      await api.restoreMember(m.id);
      setFeedback(`Restored workspace access for ${m.email}.`);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <DashboardLayout title="Identity & Audit Log" crumb="Control Plane" health={health}>
      {!user ? (
        <WorkspaceAuthGate
          featureTitle="Workspace Identity, Offboarding & Audit Trail"
          featureDesc="Manage workspace roles (Admin, Reviewer, Builder), instantly revoke offboarded member sessions, and inspect the immutable audit log."
        />
      ) : (
        <div className="page-stack animate-in">
          <div className="ops-header">
            <div>
              <span className="kicker">Access Control & Compliance</span>
              <h1 className="page-title" style={{ marginTop: 6 }}>Identity, RBAC & Audit Log</h1>
              <p className="page-subtitle">
                Signed in as <strong>{user.email}</strong> ({user.role}). Offboarding immediately deletes every active session token in MongoDB.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <Badge variant="safe">SAML/OIDC IdP Ready</Badge>
              <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
                <LogOut size={13} /> Sign out
              </button>
            </div>
          </div>

          {feedback && <div className="ctrl-banner ok">{feedback}</div>}
          {error && <div className="ctrl-banner err">{error}</div>}

          <SsoStatusCard />

          {!canViewAudit ? (
            <div className="panel" style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Your role is <strong>builder</strong>. Ask a workspace admin or reviewer to view member directory and audit trails.
            </div>
          ) : (
            <>
              <section className="panel">
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Users size={15} style={{ color: 'var(--emerald)' }} /> Workspace Members ({members.length})
                </h2>
                <div className="ctrl-table-wrap">
                  <table className="ctrl-table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Active Sessions</th>
                        <th>Offboarding</th>
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((m) => (
                        <tr key={m.id}>
                          <td>
                            <strong style={{ display: 'block', fontSize: 13 }}>{m.name}</strong>
                            <span className="ctrl-mono-dim">{m.email}</span>
                          </td>
                          <td>
                            {isAdmin ? (
                              <select
                                className="ctrl-input"
                                style={{ width: 'auto', padding: '4px 8px' }}
                                value={m.role}
                                onChange={(e) => handleRole(m.id, e.target.value)}
                              >
                                <option value="admin">admin</option>
                                <option value="reviewer">reviewer</option>
                                <option value="builder">builder</option>
                              </select>
                            ) : (
                              <Badge variant="low">{m.role}</Badge>
                            )}
                          </td>
                          <td>
                            <Badge variant={m.status === 'active' ? 'safe' : 'critical'}>{m.status}</Badge>
                          </td>
                          <td className="ctrl-mono-dim">{m.activeSessions ?? 0}</td>
                          <td>
                            {isAdmin && m.id !== user.id ? (
                              m.status === 'active' ? (
                                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleRevoke(m)}>
                                  <ShieldOff size={12} /> Offboard & revoke
                                </button>
                              ) : (
                                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleRestore(m)}>
                                  <UserCheck size={12} /> Restore
                                </button>
                              )
                            ) : (
                              <span className="ctrl-mono-dim">{m.id === user.id ? 'Current session' : 'Admin only'}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="panel">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500 }}>
                    Immutable Audit Trail ({events.length})
                  </h2>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <select className="ctrl-input" style={{ width: 'auto' }} value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
                      <option value="">All events</option>
                      <option value="auth.">Auth & logins</option>
                      <option value="member.">Member / RBAC</option>
                      <option value="scan.">Scans</option>
                      <option value="app.">Apps & reviews</option>
                      <option value="vault.">Secrets Vault</option>
                      <option value="shadow.">Shadow AI</option>
                      <option value="policy.">Policies</option>
                      <option value="ai.">AI Gateway</option>
                      <option value="datasource.">Data Access</option>
                    </select>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={loadData} aria-label="Refresh audit events">
                      <RefreshCw size={13} />
                    </button>
                  </div>
                </div>
                <div className="ctrl-table-wrap">
                  <table className="ctrl-table">
                    <thead>
                      <tr>
                        <th>Action</th>
                        <th>Actor</th>
                        <th>Summary</th>
                        <th>Timestamp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.map((e) => (
                        <tr key={e.id}>
                          <td><code style={{ color: 'var(--emerald)', fontSize: 11.5 }}>{e.action}</code></td>
                          <td className="ctrl-mono-dim">{e.actorEmail} ({e.actorRole})</td>
                          <td style={{ fontSize: 12.5 }}>{e.summary}</td>
                          <td className="ctrl-mono-dim">{new Date(e.createdAt).toLocaleString()}</td>
                        </tr>
                      ))}
                      {events.length === 0 && (
                        <tr>
                          <td colSpan={4} style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 24 }}>
                            No audit events matching this filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
