import { PriorityChip, StatusChip } from '../ui';
import { formatDue, formatShortDate } from '../../utils/dates';
import styles from '../ui/Table.module.css';

/**
 * Task list with due date and priority. Reusable on any page that lists tasks.
 * - Second column shows the status, or the owner when `ownerName(task)` is given.
 * - relativeDates: show "Today" / "Tomorrow" instead of the date.
 * - maxHeight: scroll inside the panel past this height.
 */
export default function TaskTable({
  tasks,
  onTaskClick,
  ownerName,
  relativeDates = false,
  maxHeight,
  emptyText = 'No tasks yet.',
}) {
  if (!tasks.length) {
    return <p className={styles.empty}>{emptyText}</p>;
  }

  const showOwner = typeof ownerName === 'function';
  const due = relativeDates ? formatDue : formatShortDate;

  return (
    <div className={styles.scroll} style={{ maxHeight }}>
      <table className={styles.table} style={{ minWidth: 500 }}>
        <thead>
          <tr>
            <th scope="col" style={{ width: showOwner ? '50%' : '58%' }}>Task</th>
            <th scope="col">{showOwner ? 'Owner' : 'Status'}</th>
            <th scope="col">Due</th>
            <th scope="col">Priority</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr
              key={task.id}
              onClick={onTaskClick ? () => onTaskClick(task) : undefined}
              className={onTaskClick ? styles.clickable : undefined}
            >
              <td>
                <span className={styles.primary}>{task.title}</span>
                <span className={styles.secondary}>{task.code ?? task.id}</span>
              </td>
              <td>{showOwner ? ownerName(task) : <StatusChip status={task.status} />}</td>
              <td className={styles.nowrap}>{due(task.dueDate)}</td>
              <td>
                <PriorityChip priority={task.priority} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
