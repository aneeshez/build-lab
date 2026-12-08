import { statusLabel } from '../../../config/statuses';
import { formatDateTime } from '../../../utils/dates';
import styles from './TaskHistory.module.css';

const FIELD_WORDS = { title: 'the title', description: 'the description', priority: 'the priority', dueDate: 'the due date', tag: 'the category' };

function describe(entry, memberById) {
  const name = (id) => memberById[id]?.name ?? 'someone';
  switch (entry.type) {
    case 'created':
      return 'created the task';
    case 'status':
      return `moved it from ${statusLabel(entry.from)} to ${statusLabel(entry.to)}`;
    case 'assigned':
      return entry.to ? `assigned it to ${name(entry.to)}` : `unassigned ${name(entry.from)}`;
    case 'edited':
      return `changed ${(entry.note || '').split(', ').map((f) => FIELD_WORDS[f] ?? f).join(', ')}`;
    default:
      return entry.type;
  }
}

/** Everything that happened to the task, newest first. */
export default function TaskHistory({ history, memberById }) {
  const entries = [...history].reverse();
  return (
    <ol className={styles.list}>
      {entries.map((entry, i) => (
        <li key={`${entry.at}-${i}`}>
          <span className={styles.dot} aria-hidden="true" />
          <div>
            <p>
              <strong className={styles.who}>{entry.by}</strong> {describe(entry, memberById)}
            </p>
            {entry.type !== 'edited' && entry.note && <p className={styles.note}>“{entry.note}”</p>}
            <p className={styles.time}>{formatDateTime(entry.at)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
