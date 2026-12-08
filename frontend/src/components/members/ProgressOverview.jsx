import { STATUSES, STATUS_COLOR } from '../../config/statuses';
import { Button, Chip, DonutChart, Panel } from '../ui';
import styles from './ProgressOverview.module.css';

/**
 * Donut + legend of how tasks are spread across the statuses.
 * counts: { todo: 3, in_progress: 2, in_review: 2, completed: 2, blocked: 1 }
 * center: 'completed' shows "20% completed" in the ring; 'total' shows "145 tasks".
 * periodLabel: shown on the right (a button only if onPeriodClick is given); pass null to hide it.
 */
export default function ProgressOverview({
  title = 'Progress overview',
  counts,
  center = 'completed',
  periodLabel = 'This term',
  onPeriodClick,
}) {
  const total = STATUSES.reduce((sum, s) => sum + (counts[s.key] ?? 0), 0);
  const percent = (n) => (total ? Math.round((n / total) * 100) : 0);

  const rows = STATUSES.map((status) => ({
    ...status,
    count: counts[status.key] ?? 0,
    color: STATUS_COLOR[status.key],
  }));

  return (
    <Panel
      title={title}
      action={
        periodLabel &&
        (onPeriodClick ? (
          <Button variant="outline" size="sm" className={styles.period} onClick={onPeriodClick}>
            {periodLabel}
          </Button>
        ) : (
          <Chip>{periodLabel}</Chip>
        ))
      }
    >
      <div className={styles.body}>
        <DonutChart
          segments={rows.map((r) => ({ key: r.key, value: r.count, color: r.color }))}
          centerValue={center === 'total' ? total : `${percent(counts.completed ?? 0)}%`}
          centerLabel={center === 'total' ? 'tasks' : 'completed'}
        />

        <ul className={styles.legend}>
          {rows.map((row) => (
            <li key={row.key}>
              <span className={styles.dot} style={{ background: row.color }} aria-hidden="true" />
              <span className={styles.label}>{row.label}</span>
              <span className={styles.count}>{row.count}</span>
              <span className={styles.percent}>{percent(row.count)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
