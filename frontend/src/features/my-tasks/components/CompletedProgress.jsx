import styles from './CompletedProgress.module.css';

/** Small pill: green ring + "2 of 10 completed" + next due date. */
export default function CompletedProgress({ completed, total, note }) {
  const size = 44;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = total ? completed / total : 0;

  return (
    <div className={styles.pill}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(243,237,241,0.1)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--success)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${pct * c} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div>
        <p className={styles.count}>
          {completed} of {total} completed
        </p>
        <p className={styles.note}>{note}</p>
      </div>
    </div>
  );
}
