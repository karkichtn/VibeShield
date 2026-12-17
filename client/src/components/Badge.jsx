import { SEVERITY_META } from '../utils/formatters';

export function SeverityBadge({ severity }) {
  const key = String(severity || 'medium').toLowerCase();
  const meta = SEVERITY_META[key] || SEVERITY_META.medium;
  return <span className={`badge ${meta.badgeClass}`}>{meta.label}</span>;
}

export function Badge({ variant = 'neutral', children, className = '' }) {
  return <span className={`badge badge-${variant} ${className}`}>{children}</span>;
}
