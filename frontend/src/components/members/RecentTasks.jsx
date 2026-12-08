import { Button, Panel } from '../ui';
import TaskTable from './TaskTable';

/** The member's most recent tasks with a "View all tasks" shortcut. */
export default function RecentTasks({ tasks, limit = 5, onViewAll, onTaskClick }) {
  return (
    <Panel
      title="Recent tasks"
      action={
        onViewAll && (
          <Button variant="primary" size="sm" onClick={onViewAll} style={{ fontSize: 15, height: 40 }}>
            View all tasks
          </Button>
        )
      }
    >
      <TaskTable tasks={tasks.slice(0, limit)} onTaskClick={onTaskClick} />
    </Panel>
  );
}
