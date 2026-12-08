import { Link } from 'react-router-dom';
import { Avatar, Chip, PriorityChip, StatusChip } from '../../../components/ui';
import { dueInfo } from '../../../utils/dates';
import styles from './TaskListView.module.css';

/**
 * Task list: a table-like grid on wide screens, stacked cards on phones.
 * Each row links to the task's details page.
 */
export default function TaskListView({ tasks, memberById, emptyText = 'No tasks match these filters.' }) {
  if (!tasks.length) return <p className={styles.empty}>{emptyText}</p>;

  return (
    <div className={styles.list} role="table" aria-label="Tasks">
      <div className={`${styles.row} ${styles.header}`} role="row">
        <span role="columnheader">Task</span>
        <span role="columnheader">Assignee</span>
        <span role="columnheader">Status</span>
        <span role="columnheader">Priority</span>
        <span role="columnheader">Due</span>
      </div>
      {tasks.map((task) => {
        const member = memberById[task.assigneeId];
        const due = dueInfo(task.dueDate, task.status);
        return (
          <Link key={task.id} to={`/tasks/${task.id}`} className={styles.row} role="row">
            <span className={styles.task} role="cell">
              <span className={styles.title}>{task.title}</span>
              <span className={styles.meta}>
                {task.id} · {task.tag}
              </span>
            </span>
            <span className={styles.assignee} role="cell">
              {member ? (
                <>
                  <Avatar name={member.name} size={32} color={member.avatarColor} />
                  <span className={styles.name}>{member.name}</span>
                </>
              ) : (
                <span className={styles.unassigned}>Unassigned</span>
              )}
            </span>
            <span className={styles.status} role="cell">
              <StatusChip status={task.status} />
            </span>
            <span className={styles.priority} role="cell">
              <PriorityChip priority={task.priority} />
            </span>
            <span className={styles.due} role="cell">
              {due.tone === 'neutral' ? <span className={styles.date}>{due.text}</span> : <Chip tone={due.tone}>{due.text}</Chip>}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
