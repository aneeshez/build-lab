import { useNavigate } from 'react-router-dom';
import { Panel } from '../../../components/ui';
import { TaskTable } from '../../../components/members';
import { daysFromToday } from '../../../utils/dates';

/** Unfinished tasks that are late or due in the next 7 days, earliest first. A row opens the task. */
export default function UpcomingDeadlinesCard({ tasks, memberById, limit = 8 }) {
  const navigate = useNavigate();
  const rows = tasks
    .filter((t) => t.status !== 'completed' && t.dueDate && daysFromToday(t.dueDate) <= 7)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, limit);

  return (
    <Panel
      title="Upcoming deadlines"
      action={
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            height: 'var(--size-control-md)',
            padding: '0 20px',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--accent-button)',
            color: 'var(--on-accent)',
            whiteSpace: 'nowrap',
          }}
        >
          Due this week
        </span>
      }
    >
      <TaskTable
        tasks={rows}
        relativeDates
        maxHeight={340}
        ownerName={(task) => memberById[task.assigneeId]?.name.split(' ')[0] ?? 'Unassigned'}
        onTaskClick={(task) => navigate(`/tasks/${task.id}`)}
        emptyText="Nothing is due in the next 7 days."
      />
    </Panel>
  );
}
