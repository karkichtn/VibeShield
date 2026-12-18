import { ArrowLeft, Lock, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { WorkspaceAuthGate } from '../components/WorkspaceAuthGate';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export function LiveAppPage() {
  const { slug } = useParams();
  const { user, loading } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user || !slug) return;
    setError('');
    setData(null);
    api.renderHostedApp(slug).then(setData).catch((err) => setError(err.message));
  }, [user, slug]);

  if (loading) {
    return <div style={{ padding: 48, color: 'var(--text-secondary)' }}>Checking workspace session...</div>;
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-void)', padding: '60px 24px' }}>
        <WorkspaceAuthGate
          featureTitle={`Protected App: /live/${slug}`}
          featureDesc="This internal app is private by default. Sign in with an active workspace account to pass the VibeShield auth gate."
        />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-void)' }}>
      <header
        style={{
          height: 54,
          padding: '0 20px',
          borderBottom: '1px solid var(--line-dim)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          background: '#080b09',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link to="/apps" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Apps
          </Link>
          <Badge variant="safe"><Lock size={10} /> /live/{slug}</Badge>
          {data?.bundle?.isSample && <Badge variant="medium">SAMPLE APP</Badge>}
        </div>
        <span className="ctrl-mono-dim">
          {user.email} ({user.role}) · sandboxed iframe
        </span>
      </header>

      {error ? (
        <div className="panel" style={{ maxWidth: 540, margin: '60px auto', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <ShieldAlert size={18} style={{ color: 'var(--ember)', flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong style={{ fontSize: 16 }}>Access blocked by governance gate</strong>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, marginTop: 6 }}>{error}</p>
          </div>
        </div>
      ) : data ? (
        <iframe
          title={data.bundle.title}
          sandbox="allow-scripts"
          srcDoc={data.renderedHtml}
          style={{ flex: 1, width: '100%', border: 'none', minHeight: 'calc(100vh - 54px)', background: '#070b09' }}
        />
      ) : (
        <div style={{ padding: 36, color: 'var(--text-muted)' }}>Rendering sandboxed bundle...</div>
      )}
    </div>
  );
}
