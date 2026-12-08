import { ListTodo, Check, Clock3, Undo2 } from 'lucide-react';
import { StatCard } from '../../../components/ui';
import { daysFromToday } from '../../../utils/dates';
import styles from './TaskStatsRow.module.css';

/** The four summary cards at the top of Team progress. */
export default function TaskStatsRow({ tasks, sentBack }) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'completed').length;
  const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
  const weekAgo = Date.now() - 7 * 86400000;
  const newThisWeek = tasks.filter((t) => Date.parse(t.createdAt) >= weekAgo).length;
  const dueTomorrow = tasks.filter((t) => t.status !== 'completed' && t.dueDate && daysFromToday(t.dueDate) === 1).length;

  return (
    <section className={styles.row} aria-label="Task summary">
      <StatCard icon={ListTodo} tone="plum" badge={newThisWeek ? `+${newThisWeek} this week` : 'None new this week'} label="Total tasks" value={total} />
      <StatCard
        icon={Check}
        tone="green"
        badge={`${total ? Math.round((completed / total) * 100) : 0}%`}
        label="Completed"
        value={completed}
      />
      <StatCard
        icon={Clock3}
        tone="amber"
        badge={dueTomorrow ? `${dueTomorrow} due tomorrow` : 'None due tomorrow'}
        label="In progress"
        value={inProgress}
      />
      <StatCard icon={Undo2} tone="rose" badge="So far" label="Sent back" value={sentBack} />
    </section>
  );
}
