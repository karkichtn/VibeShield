import { AlertCircle, AlertTriangle, Info } from 'lucide-react';

export function FeedbackBanner({ variant = 'error', title, message, action }) {
  const Icon = variant === 'error' ? AlertCircle : variant === 'warn' ? AlertTriangle : Info;
  return (
    <div className={`banner banner-${variant}`} role={variant === 'error' ? 'alert' : 'status'}>
      <Icon size={16} style={{ flexShrink: 0, marginTop: 2 }} />
      <div className="banner-body">
        {title && <div className="banner-title">{title}</div>}
        <div>{message}</div>
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}

export function LoadingState({ title = 'Initializing telemetry...', description }) {
  return (
    <div className="loading-state">
      <div className="radar-loader" aria-hidden="true" />
      <div className="mono" style={{ fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--cyan)' }}>
        {title}
      </div>
      {description && (
        <div style={{ color: 'var(--text-muted)', fontSize: 12.5, maxWidth: 420 }}>{description}</div>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-icon">
          <Icon size={20} />
        </div>
      )}
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 15.5 }}>{title}</div>
      {description && (
        <p style={{ color: 'var(--text-muted)', fontSize: 13, maxWidth: 440 }}>{description}</p>
      )}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}
