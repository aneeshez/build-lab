import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Ban, Check, ListTodo, Pencil, Play, Plus, Send, Undo2 } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import { Button, Chip, ErrorState, Panel, ProgressBar, StatCard, useToast } from '../../components/ui';
import { ProgressOverview } from '../../components/members';
import { useAuth } from '../../auth/AuthContext';
import { getSprint, updateSprint } from '../../services/sprintService';
import { listMembers, listTasks } from '../../services/taskService';
import TaskListView from '../tasks/components/TaskListView';
import { SPRINT_STATUS, sprintDates, sprintTiming, timeUsed } from './sprintUtils';
import styles from './Sprints.module.css';

/** One sprint: goal, dates, progress and its tasks. Mentors start, complete and edit it. */
export default function SprintDetailsPage() {
  const { sprintId } = useParams();
  const navigate = useNavigate();
  const { user, can } = useAuth();
  const [sprint, setSprint] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setError(null);
    setAttempt((a) => a + 1);
  };
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSprint(null);
    (async () => {
      const s = await getSprint(sprintId);
      const [t, m] = await Promise.all([listTasks({ sprintId }), listMembers(s.projectId)]);
      if (cancelled) return;
      setSprint(s);
      setTasks(t);
      setMembers(m);
    })().catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [sprintId, attempt]);

  const memberById = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members]);
  // Numbers are for the whole team (sent with the sprint). Students only get their own tasks in the list.
  const counts = sprint?.counts ?? {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const done = counts.completed ?? 0;
  const workPct = total ? Math.round((done / total) * 100) : 0;
  const listed = tasks;

  const setStatus = async (status) => {
    setBusy(true);
    try {
      setSprint(await updateSprint(sprint.id, { status }));
      setTasks(await listTasks({ sprintId: sprint.id }));
      toast.success(status === 'active' ? `${sprint.name} started.` : `${sprint.name} completed.`);
    } catch (err) {
      toast.error(`Couldn't update ${sprint.name}. ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const back = (
    <Link to="/sprints" className={styles.back}>
      <Undo2 size={18} strokeWidth={1.8} aria-hidden="true" />
      Back to sprints
    </Link>
  );

  if (!sprint) {
    return (
      <div className={styles.page}>
        <PageHeader title="Sprint" action={back} />
        {error ? (
          <ErrorState title="Couldn't open this sprint" message={error} onRetry={retry} />
        ) : (
          <Panel>
            <p className={styles.muted}>Loading sprint…</p>
          </Panel>
        )}
      </div>
    );
  }

  const status = SPRINT_STATUS[sprint.status];
  const used = timeUsed(sprint);

  return (
    <div className={styles.page}>
      <PageHeader title={sprint.name} subtitle={`${sprintDates(sprint)} · ${sprintTiming(sprint)}`} action={back} />

      <Panel glow>
        <div className={styles.hero}>
          <div className={styles.heroText}>
            <Chip tone={status.tone}>{status.label}</Chip>
            <p className={styles.heroLabel}>Sprint goal</p>
            <p className={styles.heroGoal}>{sprint.goal || 'No goal set.'}</p>
          </div>
          {can('sprints.manage') && (
            <div className={styles.heroButtons}>
              {sprint.status === 'planned' && (
                <Button variant="primary" icon={Play} disabled={busy} onClick={() => setStatus('active')}>
                  Start sprint
                </Button>
              )}
              {sprint.status === 'active' && (
                <Button variant="light" icon={Check} disabled={busy} onClick={() => setStatus('completed')}>
                  Complete sprint
                </Button>
              )}
              {sprint.status !== 'completed' && (
                <Button variant="outline" icon={Plus} onClick={() => navigate(`/tasks/new?sprint=${sprint.id}&project=${sprint.projectId}`)}>
                  Add task
                </Button>
              )}
              <Button variant="outline" icon={Pencil} onClick={() => navigate(`/sprints/${sprint.id}/edit`)}>
                Edit
              </Button>
            </div>
          )}
        </div>
      </Panel>

      <section className={styles.stats} aria-label="Sprint summary">
        <StatCard icon={ListTodo} tone="plum" label="Tasks" value={total} badge={sprint.status === 'active' ? 'This sprint' : status.label} />
        <StatCard icon={Check} tone="green" label="Completed" value={done} badge={`${workPct}%`} />
        <StatCard icon={Send} tone="violet" label="In review" value={counts.in_review ?? 0} badge="Waiting" />
        <StatCard icon={Ban} tone="rose" label="Blocked" value={counts.blocked ?? 0} badge={counts.blocked ? 'Needs help' : 'None'} />
      </section>

      <div className={styles.twoCol}>
        <ProgressOverview title="Task status" counts={counts} periodLabel={null} />
        <Panel title="Time and work">
          <div className={styles.bars}>
            <div>
              <p className={styles.barLabel}>
                <span>Time used</span>
                <span>{sprint.status === 'planned' ? 'Not started' : `${used}%`}</span>
              </p>
              <ProgressBar value={sprint.status === 'planned' ? 0 : used} color="var(--ink-muted)" label="Time used" />
            </div>
            <div>
              <p className={styles.barLabel}>
                <span>Work completed</span>
                <span>{workPct}%</span>
              </p>
              <ProgressBar value={workPct} color="var(--status-completed)" label="Work completed" />
            </div>
            <p className={styles.note}>
              {sprint.status !== 'active'
                ? sprintTiming(sprint) + '.'
                : workPct + 10 < used
                  ? `${used}% of the time is used but only ${workPct}% of the work is done. Check blocked and overdue tasks.`
                  : 'Work is keeping up with time.'}
            </p>
          </div>
        </Panel>
      </div>

      <Panel title={user.role === 'student' ? `Your tasks in this sprint (${listed.length})` : `Tasks in this sprint (${listed.length})`}>
        <TaskListView tasks={listed} memberById={memberById} emptyText="No tasks in this sprint yet." />
      </Panel>
    </div>
  );
}
