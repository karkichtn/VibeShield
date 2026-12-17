import { AlertTriangle, Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export function WorkspaceAuthGate({ featureTitle, featureDesc }) {
  const { hasUsers, authNotice, login, register } = useAuth();
  const [mode, setMode] = useState(hasUsers ? 'login' : 'register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="panel" style={{ maxWidth: 520, margin: '28px auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: 'var(--emerald-soft)',
            border: '1px solid var(--emerald-line)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--emerald)',
          }}
        >
          <Lock size={16} />
        </div>
        <div>
          <span className="kicker">Workspace Access Control</span>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 500, marginTop: 2 }}>
            {featureTitle || 'Sign in to Control Plane'}
          </h2>
        </div>
      </div>

      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55, marginBottom: 16 }}>
        {featureDesc ||
          'Protect app approvals, encrypted Vault keys, Shadow AI logs, data-access rules, and AI budgets behind RBAC sessions stored as SHA-256 hashes in MongoDB.'}
      </p>

      {!hasUsers && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--emerald-soft)',
            border: '1px solid var(--emerald-line)',
            fontSize: 12.5,
            color: '#6ee7b7',
            marginBottom: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <ShieldCheck size={14} />
          First workspace account is bootstrapped automatically as Admin.
        </div>
      )}

      {authNotice && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--ember-soft)',
            border: '1px solid var(--ember-line)',
            fontSize: 12.5,
            color: '#f0a184',
            marginBottom: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <AlertTriangle size={14} />
          {authNotice}
        </div>
      )}

      <div className="toggle-row" style={{ marginTop: 0, marginBottom: 18 }}>
        <button
          type="button"
          className={`toggle-btn ${mode === 'login' ? 'active emerald' : ''}`}
          onClick={() => { setMode('login'); setError(''); }}
        >
          Sign in
        </button>
        <button
          type="button"
          className={`toggle-btn ${mode === 'register' ? 'active emerald' : ''}`}
          onClick={() => { setMode('register'); setError(''); }}
        >
          Create account
        </button>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {mode === 'register' && (
          <label className="ctrl-field">
            <span>Full name</span>
            <input
              type="text"
              className="ctrl-input"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Priya Sharma"
            />
          </label>
        )}
        <label className="ctrl-field">
          <span>Work email</span>
          <input
            type="email"
            className="ctrl-input"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@company.example"
          />
        </label>
        <label className="ctrl-field">
          <span>Password</span>
          <input
            type="password"
            className="ctrl-input"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
          />
        </label>

        {error && (
          <p style={{ fontSize: 12.5, color: '#f0a184', margin: 0 }}>{error}</p>
        )}

        <button type="submit" className="btn btn-primary" disabled={submitting} style={{ marginTop: 4 }}>
          {submitting ? 'Authenticating...' : mode === 'register' ? 'Create workspace account' : 'Sign in'}
        </button>
      </form>

      <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 14, lineHeight: 1.5 }}>
        Local workspace session auth active (scrypt password hashing + instant offboarding revocation).
        Enterprise SAML/OIDC SSO requires connecting your IdP tenant.
      </p>
    </div>
  );
}
