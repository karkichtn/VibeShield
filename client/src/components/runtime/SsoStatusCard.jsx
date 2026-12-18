import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '../Badge';
import { api } from '../../services/api';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/+$/, '');

export function SsoStatusCard() {
  const [sso, setSso] = useState(null);

  useEffect(() => {
    api.getSsoStatus().then(setSso).catch(() => {});
  }, []);

  return (
    <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldCheck size={16} style={{ color: 'var(--emerald)' }} />
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 500 }}>
            Corporate OIDC / OAuth SSO Adapter
          </strong>
        </div>
        <Badge variant={sso?.configured ? 'safe' : 'medium'}>
          {sso?.configured ? 'SSO Active' : 'Env Setup Required'}
        </Badge>
      </div>
      {sso?.configured ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span className="ctrl-mono-dim">Issuer: {sso.issuer}</span>
          <a href={`${API_BASE}/auth/sso/start`} className="btn btn-primary btn-sm">
            Sign in via SSO <ExternalLink size={12} />
          </a>
        </div>
      ) : (
        <p className="ctrl-mono-dim" style={{ margin: 0, lineHeight: 1.55 }}>
          Standard Authorization Code OIDC routes are live (<code>GET /api/auth/sso/start</code> &amp; <code>/callback</code>). Set{' '}
          <code>OIDC_ISSUER</code>, <code>OIDC_CLIENT_ID</code>, <code>OIDC_CLIENT_SECRET</code>, and{' '}
          <code>OIDC_REDIRECT_URI</code> in <code>server/.env</code> to connect Okta, Entra ID, Google Workspace, or Keycloak.
        </p>
      )}
    </section>
  );
}
