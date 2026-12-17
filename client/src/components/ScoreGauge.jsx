import { getScoreColor } from '../utils/formatters';

export function ScoreGauge({ score = 0, totalFindings = 0, size = 168 }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = getScoreColor(clamped, totalFindings);

  return (
    <div className="score-gauge" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={`Estimated security score ${clamped} out of 100`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148,163,184,0.14)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{
            transition: 'stroke-dashoffset 0.7s cubic-bezier(0.16, 1, 0.3, 1)',
            filter: `drop-shadow(0 0 8px ${color}55)`,
          }}
        />
      </svg>
      <div className="score-gauge-center">
        <span className="score-gauge-value tabular" style={{ color }}>
          {clamped}
        </span>
        <span className="score-gauge-sub">of 100 est.</span>
      </div>
    </div>
  );
}
