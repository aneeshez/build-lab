import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Undo2 } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import { ErrorState, Panel, useToast } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { listProjects } from '../../services/projectService';
import { listSprints } from '../../services/sprintService';
import { createTask, listMembers } from '../../services/taskService';
import TaskEditor, { EMPTY_TASK } from './components/TaskEditor';
import styles from './TaskPages.module.css';

/**
 * New task form (mentors). Query options: ?assignee=<student id>, ?sprint=<sprint id>, ?project=<project id>.
 * The task goes into the mentor's project and, unless told otherwise, the project's active sprint.
 */
export default function TaskCreatePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [setup, setSetup] = useState(null); // { project, members, sprints }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // could not load the form
  const [saveError, setSaveError] = useState(null); // could not save
  const [fieldErrors, setFieldErrors] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const toast = useToast();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const projects = await listProjects(); // Django returns the projects this mentor looks after
      const project = projects.find((p) => p.id === params.get('project')) ?? projects[0];
      if (!project) throw new Error("You aren't mentoring a project yet, so there is nowhere to add the task.");
      const [members, sprints] = await Promise.all([listMembers(project.id), listSprints({ projectIds: [project.id] })]);
      if (!cancelled) setSetup({ project, members, sprints });
    })().catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [user.id, params, attempt]);

  const save = async (values) => {
    setBusy(true);
    setSaveError(null);
    try {
      const task = await createTask({ ...values, projectId: setup.project.id });
      toast.success(`Task ${task.id} created${task.assigneeId ? ' and assigned' : ''}.`);
      navigate(`/tasks/${task.id}`, { replace: true });
    } catch (err) {
      const hasFields = err.fields && Object.keys(err.fields).length > 0;
      setFieldErrors(hasFields ? err.fields : null);
      setSaveError(hasFields ? 'Please fix the highlighted fields.' : err.message);
      toast.error(`Couldn't create the task. ${hasFields ? 'Please fix the highlighted fields.' : err.message}`);
      setBusy(false);
    }
  };

  const activeSprint = setup?.sprints.find((s) => s.status === 'active');

  return (
    <div className={styles.page}>
      <PageHeader
        title="New task"
        subtitle={setup ? `${setup.project.name}. Describe the work, assign a student, and set its priority and due date.` : 'Describe the work, assign a student, and set its priority and due date.'}
        action={
          <Link to="/tasks" className={styles.back}>
            <Undo2 size={18} strokeWidth={1.8} aria-hidden="true" />
            Back to tasks
          </Link>
        }
      />
      {error && (
        <ErrorState
          message={error}
          onRetry={() => {
            setError(null);
            setAttempt((a) => a + 1);
          }}
        />
      )}
      {!error && (
        <Panel className={styles.formPanel}>
          {saveError && (
            <p className={styles.error} role="alert" style={{ marginBottom: 16 }}>
              {saveError}
            </p>
          )}
          {!setup && !error && <p className={styles.muted}>Loading…</p>}
          {setup && (
            <TaskEditor
              isNew
              members={setup.members}
              sprints={setup.sprints}
              initial={{
                ...EMPTY_TASK,
                assigneeId: params.get('assignee') ?? '',
                sprintId: params.get('sprint') ?? activeSprint?.id ?? '',
              }}
              submitLabel="Create task"
              busy={busy}
              serverErrors={fieldErrors}
              onSubmit={save}
              onCancel={() => navigate(-1)}
            />
          )}
        </Panel>
      )}
    </div>
  );
}
