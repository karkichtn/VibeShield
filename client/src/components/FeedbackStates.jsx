import { AlertCircle, AlertTriangle, Info } from 'lucide-react';

export function FeedbackBanner({ variant = 'error', title, message, action }) {
  const Icon = variant === 'error' ? AlertCircle : variant === 'warn' ? AlertTriangle : Info;
  return (
    <div className={`banner banner-${variant}`} role={variant === 'error' ? 'alert' : 'status'}>
      <Icon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
      <div className="banner-body">
        {title && <div className="banner-title">{title}</div>}
        <div>{message}</div>
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}

export function LoadingState({ title = 'Loading...', description }) {
  return (
    <div className="loading-state">
      <div className="loader-ring" aria-hidden="true" />
      <div style={{ fontWeight: 600, fontSize: 15 }}>{title}</div>
      {description && (
        <div style={{ color: 'var(--text-muted)', fontSize: 13, maxWidth: 420 }}>{description}</div>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-icon">
          <Icon size={22} />
        </div>
      )}
      <div style={{ fontWeight: 600, fontSize: 16 }}>{title}</div>
      {description && (
        <p style={{ color: 'var(--text-muted)', fontSize: 13.5, maxWidth: 440 }}>{description}</p>
      )}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
