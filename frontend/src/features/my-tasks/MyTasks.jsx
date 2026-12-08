import { useEffect, useMemo, useState } from 'react';
import Topbar from '../../components/layout/Topbar';
import PageHeader from '../../components/layout/PageHeader';
import { ErrorState, Panel, Select, useToast } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { STATUSES, TAGS, statusLabel } from '../../config/statuses';
import { openFeedback, statusActions } from '../../config/workflow';
import { listSprints } from '../../services/sprintService';
import { listTasks, updateTask } from '../../services/taskService';
import { daysFromToday, formatDue } from '../../utils/dates';
import { sprintTiming } from '../sprints/sprintUtils';
import BoardColumn from './components/BoardColumn';
import TaskCard from './components/TaskCard';
import CompletedProgress from './components/CompletedProgress';
import styles from './MyTasks.module.css';

const WINDOWS = { all: 'Any date', overdue: 'Overdue', today: 'Today', week: 'Next 7 days', later: 'Later', none: 'No date' };

const inWindow = (t, w) => {
  if (w === 'all') return true;
  if (!t.dueDate) return w === 'none';
  const d = daysFromToday(t.dueDate);
  return w === 'overdue' ? d < 0 : w === 'today' ? d === 0 : w === 'week' ? d >= 0 && d <= 7 : w === 'later' ? d > 7 : false;
};

/**
 * The student's board: every task assigned to them, one column per status.
 * Buttons and drag-and-drop only allow the moves a student may make (config/workflow.js);
 * mentors create and assign the tasks.
 */
export default function MyTasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState(null);
  const [sprint, setSprint] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setError(null);
    setAttempt((a) => a + 1);
  };
  const toast = useToast();
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');
  const [win, setWin] = useState('all');
  const [over, setOver] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listTasks(), user.teamId ? listSprints({ projectIds: [user.teamId] }) : []])
      .then(([t, s]) => {
        if (cancelled) return;
        setTasks(t);
        setSprint(s.find((x) => x.status === 'active') ?? null);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [user, attempt]);

  const move = async (task, status, note) => {
    const allowed = statusActions(task, user).find((a) => a.to === status);
    if (!allowed) {
      setNotice(status === task.status ? null : `You can't move ${task.id} there. Your mentor approves work in review.`);
      return;
    }
    if (allowed.note && !note) {
      setNotice(`Use the Block button on ${task.id} to say what is blocking it.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const updated = await updateTask(task.id, status === 'blocked' ? { status, blockedReason: note } : { status }, note);
      setTasks((list) => list.map((t) => (t.id === task.id ? updated : t)));
      toast.success(status === 'in_review' ? `${task.id} sent to your mentor for review.` : `${task.id} moved to ${statusLabel(status)}.`);
    } catch (err) {
      toast.error(`Couldn't move ${task.id}. ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const all = tasks ?? [];
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter(
      (t) => (!q || `${t.id} ${t.title} ${t.description} ${t.tag}`.toLowerCase().includes(q)) && (cat === 'all' || t.tag === cat) && inWindow(t, win),
    );
  }, [all, query, cat, win]);

  const completed = all.filter((t) => t.status === 'completed').length;
  const nd = formatDue(all.filter((t) => t.status !== 'completed' && t.dueDate).map((t) => t.dueDate).sort()[0]);
  const nextText = !all.length ? 'No tasks yet' : nd ? `Next due ${nd === 'Today' || nd === 'Tomorrow' ? nd.toLowerCase() : nd}` : 'No due dates';
  const returned = all.filter((t) => openFeedback(t)).length;
  const late = all.filter((t) => t.status !== 'completed' && t.dueDate && daysFromToday(t.dueDate) < 0).length;
  const alerts = [
    returned && `${returned} task${returned > 1 ? 's were' : ' was'} returned with feedback.`,
    late && `${late} task${late > 1 ? 's are' : ' is'} past the due date.`,
  ].filter(Boolean);

  return (
    <div className={styles.page}>
      <Topbar searchPlaceholder="Search my tasks" searchValue={query} onSearchChange={setQuery} notifications={alerts}>
        <Select
          label="Filter by category"
          value={cat}
          onChange={setCat}
          options={[{ value: 'all', label: 'All categories' }, ...TAGS.map((t) => ({ value: t, label: t }))]}
        />
        <Select label="Filter by due date" value={win} onChange={setWin} options={Object.entries(WINDOWS).map(([value, label]) => ({ value, label }))} />
      </Topbar>

      <PageHeader
        title="My tasks"
        subtitle={`${sprint ? `${sprint.name}, ${sprintTiming(sprint).toLowerCase()}. ` : ''}Move a task forward when your part is done, then submit it for review.`}
        action={<CompletedProgress completed={completed} total={all.length} note={nextText} />}
      />

      {error && <ErrorState title="Couldn't load your tasks" message={error} onRetry={retry} />}
      {notice && (
        <Panel>
          <p role="status" style={{ color: 'var(--warning)' }}>
            {notice}
          </p>
        </Panel>
      )}

      {error ? null : !tasks ? (
        <Panel>
          <p style={{ color: 'var(--ink-secondary)' }}>Loading your tasks…</p>
        </Panel>
      ) : (
        <section className={styles.board} aria-label="Task board">
          {STATUSES.map((s, si) => {
            const items = visible.filter((t) => t.status === s.key);
            return (
              <BoardColumn
                key={s.key}
                status={s}
                count={items.length}
                highlighted={si === 0}
                isOver={over === s.key}
                onDragOver={() => setOver(s.key)}
                onDragLeave={() => setOver(null)}
                onDrop={(id) => {
                  setOver(null);
                  const task = all.find((t) => t.id === id);
                  if (task) move(task, s.key);
                }}
              >
                {items.map((t) => (
                  <TaskCard key={t.id} task={t} user={user} busy={busy} onMove={move} />
                ))}
                {!items.length && si === 0 && !all.length && <p className={styles.empty}>No tasks assigned to you yet.</p>}
              </BoardColumn>
            );
          })}
        </section>
      )}
    </div>
  );
}
