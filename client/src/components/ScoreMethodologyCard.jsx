import { Calculator, Info } from 'lucide-react';

export function ScoreMethodologyCard({ compact = false }) {
  return (
    <section className="card card-pad">
      <div className="card-header" style={{ marginBottom: 12 }}>
        <div>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calculator size={15} style={{ color: 'var(--emerald)' }} />
            Estimated security score formula
          </h3>
          <p className="card-subtitle">Starts at 100 · clamped between 0 and 100</p>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))',
          gap: 8,
          marginBottom: 14,
        }}
      >
        <div className="score-rule-row">
          <span className="badge badge-critical">Critical</span>
          <span style={{ color: '#f48780', fontWeight: 600 }}>-25 pts</span>
        </div>
        <div className="score-rule-row">
          <span className="badge badge-high">High</span>
          <span style={{ color: '#f29a79', fontWeight: 600 }}>-15 pts</span>
        </div>
        <div className="score-rule-row">
          <span className="badge badge-medium">Medium</span>
          <span style={{ color: '#e8be6c', fontWeight: 600 }}>-8 pts</span>
        </div>
        <div className="score-rule-row">
          <span className="badge badge-low">Low</span>
          <span style={{ color: '#93ced1', fontWeight: 600 }}>-3 pts</span>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          fontSize: 12,
          color: 'var(--text-muted)',
          lineHeight: 1.5,
        }}
      >
        <Info size={14} style={{ flexShrink: 0, marginTop: 2, color: 'var(--cyan)' }} />
        <span>
          Static analysis can produce false positives and cannot cover business-logic flaws,
          runtime misconfigurations, or dependency CVEs. Zero matches never guarantees complete
          security or replaces a penetration test.
        </span>
      </div>
    </section>
  );
}
