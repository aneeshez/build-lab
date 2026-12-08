import styles from './DonutChart.module.css';

/**
 * Ring chart with small gaps between segments, starting at 12 o'clock.
 * segments: [{ key, value, color }]
 */
export default function DonutChart({ segments, size = 216, thickness = 26, gap = 3, centerValue, centerLabel }) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const visible = segments.filter((s) => s.value > 0);
  const gapLength = visible.length > 1 ? gap : 0;

  let offset = 0;
  const arcs = visible.map((segment) => {
    const length = (segment.value / total) * circumference;
    const arc = {
      ...segment,
      dash: `${Math.max(length - gapLength, 0)} ${circumference}`,
      offset: -offset,
    };
    offset += length;
    return arc;
  });

  return (
    <div className={styles.wrap} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={centerLabel}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {arcs.map((arc) => (
            <circle
              key={arc.key}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={thickness}
              strokeDasharray={arc.dash}
              strokeDashoffset={arc.offset}
            />
          ))}
        </g>
      </svg>
      {(centerValue || centerLabel) && (
        <div className={styles.center}>
          <span className={styles.value}>{centerValue}</span>
          <span className={styles.label}>{centerLabel}</span>
        </div>
      )}
    </div>
  );
}
