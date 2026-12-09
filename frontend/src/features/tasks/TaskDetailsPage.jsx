import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Clock3, Pencil, Trash2, Undo2 } from 'lucide-react';
import Topbar from '../../components/layout/Topbar';
import PageHeader from '../../components/layout/PageHeader';
import { Avatar, Button, Chip, ErrorState, Panel, PriorityChip, StatusChip, useToast } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { STATUS_COLOR, statusLabel } from '../../config/statuses';
import { allowedTargets, canSetAnyStatus, openFeedback, statusActions } from '../../config/workflow';
import { listSprints } from '../../services/sprintService';
import { deleteTask, getTask, listMembers, updateTask } from '../../services/taskService';
import { dueInfo, formatDateTime, formatShortDate } from '../../utils/dates';
import AssigneePicker from './components/AssigneePicker';
import FeedbackNote from './components/FeedbackNote';
import StatusControl from './components/StatusControl';
import TaskEditor from './components/TaskEditor';
import TaskHistory from './components/TaskHistory';
import styles from './TaskPages.module.css';

/** One task: read it; mentors edit and assign it; students move it along and see feedback. */
export default function TaskDetailsPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const { user, can } = useAuth();
  const [task, setTask] = useState(null);
  const [members, setMembers] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const toast = useToast();

  useEffect(() => {
    let cancelled = false;
    setTask(null);
    setError(null);
    setEditing(false);
    (async () => {
      const t = await getTask(taskId);
      const [m, s] = await Promise.all([listMembers(t.projectId), listSprints({ projectIds: [t.projectId] })]);
      if (cancelled) return;
      setTask(t);
      setMembers(m);
      setSprints(s);
    })().catch((err) => {
      // Django answers 404 for tasks that don't exist or that this user may not see.
      if (!cancelled) setError(err.status === 404 ? "This task doesn't exist, or it isn't yours to see." : err.message);
    });
    return () => {
      cancelled = true;
    };
  }, [taskId, attempt]);

  const memberById = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members]);

  /** Save a change; `done` is the message shown when it works. */
  const save = async (patch, note, done = 'Changes saved.') => {
    setBusy(true);
    setFieldErrors(null);
    try {
      setTask(await updateTask(task.id, patch, note));
      setEditing(false);
      toast.success(done);
    } catch (err) {
      const hasFields = err.fields && Object.keys(err.fields).length > 0;
      if (hasFields) setFieldErrors(err.fields);
      toast.error(`Couldn't save ${task.id}. ${hasFields ? Object.values(err.fields)[0] : err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const statusDone = (status) =>
    status === 'completed' && task.status === 'in_review'
      ? `Approved. ${task.id} is completed.`
      : status === 'in_progress' && task.status === 'in_review'
        ? `Returned to ${memberById[task.assigneeId]?.name ?? 'the student'} with your feedback.`
        : status === 'in_review'
          ? `${task.id} sent for review.`
          : `${task.id} moved to ${statusLabel(status)}.`;

  const remove = async () => {
    if (!window.confirm(`Delete ${task.id} "${task.title}"? This can't be undone.`)) return;
    setBusy(true);
    try {
      await deleteTask(task.id);
      toast.success(`${task.id} deleted.`);
      navigate('/tasks', { replace: true });
    } catch (err) {
      toast.error(`Couldn't delete ${task.id}. ${err.message}`);
      setBusy(false);
    }
  };

  const back = (
    <Link to="/tasks" className={styles.back}>
      <Undo2 size={18} strokeWidth={1.8} aria-hidden="true" />
      Back to tasks
    </Link>
  );

  if (!task) {
    return (
      <div className={styles.page}>
        <PageHeader title="Task details" action={back} />
        {error ? (
          <ErrorState
            title="Couldn't open this task"
            message={error}
            onRetry={
              error.includes("isn't yours")
                ? undefined
                : () => {
                    setError(null);
                    setAttempt((a) => a + 1);
                  }
            }
          />
        ) : (
          <Panel>
            <p className={styles.muted}>Loading task…</p>
          </Panel>
        )}
      </div>
    );
  }

  const due = dueInfo(task.dueDate, task.status);
  const sprint = sprints.find((s) => s.id === task.sprintId);
  const feedback = openFeedback(task);
  const assignee = memberById[task.assigneeId];

  return (
    <div className={styles.page}>
      <Topbar notifications={feedback && user.role === 'student' ? ['Your mentor returned this task with feedback.'] : []} />
      <PageHeader title="Task details" subtitle="Everything about one task, and who is working on it." action={back} />

      <div className={styles.detailsGrid}>
        <div className={styles.column}>
          <Panel>
            {editing ? (
              <TaskEditor
                initial={task}
                members={members}
                sprints={sprints}
                submitLabel="Save changes"
                busy={busy}
                serverErrors={fieldErrors}
                onSubmit={(values) => save(values)}
                onCancel={() => {
                  setEditing(false);
                  setFieldErrors(null);
                }}
              />
            ) : (
              <article className={styles.task}>
                <div className={styles.taskTop}>
                  <span className={styles.idPill} style={{ '--c': STATUS_COLOR[task.status] }}>
                    {task.id}
                  </span>
                  <StatusChip status={task.status} />
                  <PriorityChip priority={task.priority} />
                  <Chip>{task.tag}</Chip>
                </div>
                <h2 className={styles.taskTitle}>{task.title}</h2>
                {task.description ? (
                  <p className={styles.description}>{task.description}</p>
                ) : (
                  <p className={styles.muted}>No description yet.</p>
                )}
                <FeedbackNote feedback={feedback} forStudent={user.role === 'student'} />
                <div className={styles.taskFoot}>
                  <Chip tone={due.tone}>
                    <Clock3 size={13} strokeWidth={1.8} aria-hidden="true" />
                    {task.dueDate ? `${due.text}${due.tone !== 'neutral' ? ` (${formatShortDate(task.dueDate)})` : ''}` : due.text}
                  </Chip>
                  {(can('tasks.edit') || can('tasks.delete')) && (
                    <div className={styles.taskButtons}>
                      {can('tasks.edit') && (
                        <Button variant="outline" size="sm" icon={Pencil} onClick={() => setEditing(true)} disabled={busy}>
                          Edit
                        </Button>
                      )}
                      {can('tasks.delete') && (
                        <Button variant="danger" size="sm" icon={Trash2} onClick={remove} disabled={busy}>
                          Delete
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            )}
          </Panel>

          <Panel title="Activity">
            <TaskHistory history={task.history} memberById={memberById} />
          </Panel>
        </div>

        <div className={styles.column}>
          <Panel title="Status">
            <StatusControl
              task={task}
              actions={statusActions(task, user)}
              canSetAny={canSetAnyStatus(user)}
              targets={allowedTargets(task, user)}
              busy={busy}
              onChange={(status, note) => save(status === 'blocked' ? { status, blockedReason: note } : { status }, note, statusDone(status))}
            />
          </Panel>

          <Panel title="Assignee">
            {can('tasks.assign') ? (
              <AssigneePicker assigneeId={task.assigneeId} members={members} busy={busy} onAssign={(id) => save({ assigneeId: id ?? '' }, undefined, id ? `Assigned to ${memberById[id]?.name ?? id}.` : 'Task unassigned.')} />
            ) : assignee ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Avatar name={assignee.name} size={44} color={assignee.avatarColor} />
                <div>
                  <p style={{ fontSize: 17, lineHeight: '22px' }}>{assignee.id === user.id ? `${assignee.name} (you)` : assignee.name}</p>
                  <p style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>{assignee.title}</p>
                </div>
              </div>
            ) : (
              <p className={styles.muted}>Nobody is assigned yet.</p>
            )}
          </Panel>

          <Panel title="Details">
            <dl className={styles.facts}>
              <dt>Sprint</dt>
              <dd>{sprint ? <Link to={`/sprints/${sprint.id}`}>{sprint.name}</Link> : 'Backlog'}</dd>
              <dt>Priority</dt>
              <dd>
                <PriorityChip priority={task.priority} />
              </dd>
              <dt>Due date</dt>
              <dd>{task.dueDate ? formatShortDate(task.dueDate) : 'None'}</dd>
              <dt>Category</dt>
              <dd>{task.tag}</dd>
              <dt>Created by</dt>
              <dd>{task.createdBy}</dd>
              <dt>Created</dt>
              <dd>{formatDateTime(task.createdAt)}</dd>
              <dt>Last updated</dt>
              <dd>{formatDateTime(task.updatedAt)}</dd>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
