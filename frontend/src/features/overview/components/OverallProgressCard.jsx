import styles from './OverallProgressCard.module.css';

/** Summary card with a ring: share of all tasks that are completed. */
export default function OverallProgressCard({ completed, total }) {
  const pct = total ? Math.round((completed / total) * 100) : 0;
  const size = 92;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  return (
    <article className={styles.card}>
      <div className={styles.ring}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-chip)" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={stroke}
            strokeDasharray={`${(pct / 100) * c} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <span className={styles.pct}>{pct}%</span>
      </div>
      <div>
        <p className={styles.label}>Overall progress</p>
        <p className={styles.value}>
          {completed} of {total} tasks completed
        </p>
      </div>
    </article>
  );
}
