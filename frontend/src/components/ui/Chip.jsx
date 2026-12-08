import { statusLabel, PRIORITIES } from '../../config/statuses';
import styles from './Chip.module.css';

/**
 * Small rounded label. 12px text, padding 3 x 10, radius 10.
 * tone: a status key ('todo', 'in_progress', ...), a priority ('high' | 'medium' | 'low'),
 *       a status ('danger' | 'warning' | 'success'), 'neutral' or 'accent'.
 */
export default function Chip({ tone = 'neutral', dot = false, children, className = '' }) {
  return (
    <span className={`${styles.chip} ${styles[tone] ?? ''} ${className}`}>
      {dot && <span className={styles.dot} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Status chip: always shows the status name, never colour alone. */
export function StatusChip({ status }) {
  return (
    <Chip tone={status} dot>
      {statusLabel(status)}
    </Chip>
  );
}

export function PriorityChip({ priority }) {
  return <Chip tone={priority}>{PRIORITIES[priority] ?? priority}</Chip>;
}
