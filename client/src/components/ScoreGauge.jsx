export function getScoreColor(score, totalFindings = 0) {
  if (totalFindings === 0) return '#10b981';
  if (score >= 90) return '#10b981';
  if (score >= 70) return '#38bdf8';
  if (score >= 40) return '#eab308';
  return '#ff3355';
}

export function ScoreGauge({ score = 0, totalFindings = 0, size = 152 }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const strokeWidth = 8;
  const radius = (size - strokeWidth - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = getScoreColor(clamped, totalFindings);

  return (
    <div className="score-gauge" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-label={`Estimated security score ${clamped} out of 100`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius + 6}
          fill="none"
          stroke="rgba(0,229,255,0.16)"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(125,175,215,0.14)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{
            transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
            filter: `drop-shadow(0 0 8px ${color}66)`,
          }}
        />
      </svg>
      <div className="score-gauge-center">
        <span className="score-gauge-value tabular" style={{ color }}>
          {clamped}
        </span>
        <span className="score-gauge-sub">/ 100 est</span>
      </div>
    </div>
  );
}
