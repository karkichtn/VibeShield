import { Calculator, Info } from 'lucide-react';

export function ScoreMethodologyCard({ compact = false }) {
  return (
    <div className="card card-pad">
      <div className="card-header" style={{ marginBottom: 12 }}>
        <div>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calculator size={16} style={{ color: 'var(--accent-blue)' }} />
            Estimated Security Score Methodology
          </h3>
          <p className="card-subtitle">
            Deterministic calculation starting at 100 and clamped between 0 and 100
          </p>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div className="score-rule-row">
          <span className="badge badge-critical">Critical</span>
          <span className="mono" style={{ color: '#fda4af', fontWeight: 600 }}>-25 pts</span>
        </div>
        <div className="score-rule-row">
          <span className="badge badge-high">High</span>
          <span className="mono" style={{ color: '#fdba74', fontWeight: 600 }}>-15 pts</span>
        </div>
        <div className="score-rule-row">
          <span className="badge badge-medium">Medium</span>
          <span className="mono" style={{ color: '#fcd34d', fontWeight: 600 }}>-8 pts</span>
        </div>
        <div className="score-rule-row">
          <span className="badge badge-low">Low</span>
          <span className="mono" style={{ color: '#7dd3fc', fontWeight: 600 }}>-3 pts</span>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          fontSize: 12.5,
          color: 'var(--text-muted)',
          lineHeight: 1.5,
        }}
      >
        <Info size={15} style={{ flexShrink: 0, marginTop: 2, color: 'var(--accent-blue)' }} />
        <span>
          Static-analysis findings can include false positives and cannot cover business-logic bugs,
          runtime misconfigurations, or dependency CVEs. Zero matches never guarantees a repository is
          completely secure or penetration-tested.
        </span>
      </div>
    </div>
  );
}
