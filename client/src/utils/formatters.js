export function formatDate(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function getScoreColor(score, totalFindings = 0) {
  if (totalFindings === 0) return '#22c55e';
  if (score >= 90) return '#22c55e';
  if (score >= 70) return '#38bdf8';
  if (score >= 40) return '#f59e0b';
  return '#f43f5e';
}

export const SEVERITY_META = {
  critical: { label: 'Critical', color: '#f43f5e', badgeClass: 'badge-critical', penalty: 25 },
  high: { label: 'High', color: '#fb923c', badgeClass: 'badge-high', penalty: 15 },
  medium: { label: 'Medium', color: '#f59e0b', badgeClass: 'badge-medium', penalty: 8 },
  low: { label: 'Low', color: '#38bdf8', badgeClass: 'badge-low', penalty: 3 },
};

export function getPriorityBadgeClass(priority) {
  switch (String(priority || '').toLowerCase()) {
    case 'immediate':
      return 'badge-critical';
    case 'high':
      return 'badge-high';
    case 'medium':
      return 'badge-medium';
    case 'low':
      return 'badge-low';
    default:
      return 'badge-neutral';
  }
}
