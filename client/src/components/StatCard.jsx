export function StatCard({ label, value, meta, icon: Icon, accent = 'var(--accent-purple)' }) {
  return (
    <div className="card stat-card" style={{ '--stat-accent': accent }}>
      <div className="stat-top">
        <span>{label}</span>
        {Icon && (
          <span className="stat-icon" style={{ color: accent }}>
            <Icon size={16} />
          </span>
        )}
      </div>
      <div className="stat-value tabular">{value}</div>
      {meta && <div className="stat-meta">{meta}</div>}
    </div>
  );
}
