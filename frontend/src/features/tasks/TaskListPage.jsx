import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import Topbar from '../../components/layout/Topbar';
import PageHeader from '../../components/layout/PageHeader';
import { Button, ErrorState, Panel, PillTabs, Select } from '../../components/ui';
import { PRIORITIES, STATUSES, countByStatus } from '../../config/statuses';
import { daysFromToday } from '../../utils/dates';
import { useAuth } from '../../auth/AuthContext';
import { listMembers, listTasks } from '../../services/taskService';
import { listSprints } from '../../services/sprintService';
import TaskListView from './components/TaskListView';
import styles from './TaskListPage.module.css';

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
// Open work first: completed tasks always sink to the bottom.
const doneLast = (a, b) => (a.status === 'completed') - (b.status === 'completed');
const SORTS = {
  due: { label: 'Sort: due date', compare: (a, b) => doneLast(a, b) || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') },
  priority: { label: 'Sort: priority', compare: (a, b) => doneLast(a, b) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] },
  updated: { label: 'Sort: last updated', compare: (a, b) => b.updatedAt.localeCompare(a.updatedAt) },
};

const DUE = {
  all: { label: 'Any due date', test: () => true },
  overdue: { label: 'Overdue', test: (t) => t.status !== 'completed' && t.dueDate && daysFromToday(t.dueDate) < 0 },
  week: { label: 'Due in 7 days', test: (t) => t.status !== 'completed' && t.dueDate && daysFromToday(t.dueDate) >= 0 && daysFromToday(t.dueDate) <= 7 },
};

/**
 * Task list. Students see the tasks assigned to them; mentors every task in their projects;
 * admins every task. Filters: status, assignee, priority, sprint, due date, search.
 */
export default function TaskListPage() {
  const navigate = useNavigate();
  const { user, can } = useAuth();
  const isStudent = user.role === 'student';
  const [params, setParams] = useSearchParams();
  const [tasks, setTasks] = useState(null);
  const [members, setMembers] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setError(null);
    setAttempt((a) => a + 1);
  };

  // Filters live in the URL so a filtered list can be shared or bookmarked.
  const status = params.get('status') ?? 'all';
  const assignee = params.get('assignee') ?? 'all';
  const priority = params.get('priority') ?? 'all';
  const sort = params.get('sort') ?? 'due';
  const sprint = params.get('sprint') ?? 'all';
  const dueWindow = params.get('due') ?? 'all';
  const search = params.get('q') ?? '';
  const setParam = (key, value, fallback) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (value === fallback || value === '') next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const t = await listTasks();
      const projectIds = [...new Set(t.map((x) => x.projectId))];
      const [m, s] = await Promise.all([
        Promise.all(projectIds.map((id) => listMembers(id))).then((lists) => lists.flat()),
        listSprints({ projectIds }),
      ]);
      if (cancelled) return;
      setTasks(t);
      setMembers(m);
      setSprints(s);
    })()
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [user, attempt]);

  const memberById = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members]);

  // Everything except the status filter, so the status tabs can show counts.
  const narrowed = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (tasks ?? []).filter(
      (t) =>
        (assignee === 'all' || (assignee === 'unassigned' ? !t.assigneeId : t.assigneeId === assignee)) &&
        (priority === 'all' || t.priority === priority) &&
        (sprint === 'all' || (sprint === 'backlog' ? !t.sprintId : t.sprintId === sprint)) &&
        DUE[dueWindow].test(t) &&
        (!q || `${t.id} ${t.title} ${t.description} ${t.tag} ${memberById[t.assigneeId]?.name ?? ''}`.toLowerCase().includes(q)),
    );
  }, [tasks, assignee, priority, sprint, dueWindow, search, memberById]);

  const counts = countByStatus(narrowed);
  const visible = narrowed.filter((t) => status === 'all' || t.status === status).sort(SORTS[sort].compare);
  const late = (tasks ?? []).filter((t) => t.status !== 'completed' && t.dueDate && daysFromToday(t.dueDate) < 0).length;

  const tabs = [
    { key: 'all', label: `All ${narrowed.length}` },
    ...STATUSES.map((s) => ({ key: s.key, label: `${s.label} ${counts[s.key]}` })),
  ];

  return (
    <div className={styles.page}>
      <Topbar
        searchPlaceholder="Search tasks"
        searchValue={search}
        onSearchChange={(v) => setParam('q', v, '')}
        notifications={late ? [`${late} task${late > 1 ? 's are' : ' is'} past the due date.`] : []}
      />

      <PageHeader
        title={isStudent ? 'Task list' : user.role === 'admin' ? 'All tasks' : 'Tasks'}
        subtitle={
          isStudent
            ? 'Every task assigned to you, with its deadline and status.'
            : user.role === 'admin'
              ? 'Every task in every project.'
              : 'Every task in the projects you mentor. Create, assign and track them.'
        }
        action={
          can('tasks.create') && (
            <Button variant="primary" icon={Plus} onClick={() => navigate('/tasks/new')}>
              New task
            </Button>
          )
        }
      />

      <div className={styles.filters}>
        <PillTabs tabs={tabs} active={status} onChange={(v) => setParam('status', v, 'all')} label="Filter by status" />
        <div className={styles.selects}>
          {!isStudent && (
            <Select
              size="md"
              label="Filter by assignee"
              value={assignee}
              onChange={(v) => setParam('assignee', v, 'all')}
              options={[
                { value: 'all', label: 'Everyone' },
                { value: 'unassigned', label: 'Unassigned' },
                ...members.map((m) => ({ value: m.id, label: m.name })),
              ]}
            />
          )}
          <Select
            size="md"
            label="Filter by sprint"
            value={sprint}
            onChange={(v) => setParam('sprint', v, 'all')}
            options={[
              { value: 'all', label: 'All sprints' },
              ...sprints.map((s) => ({ value: s.id, label: `${s.name}${s.status === 'active' ? ' (active)' : ''}` })),
              { value: 'backlog', label: 'Backlog' },
            ]}
          />
          <Select
            size="md"
            label="Filter by due date"
            value={dueWindow}
            onChange={(v) => setParam('due', v, 'all')}
            options={Object.entries(DUE).map(([value, d]) => ({ value, label: d.label }))}
          />
          <Select
            size="md"
            label="Filter by priority"
            value={priority}
            onChange={(v) => setParam('priority', v, 'all')}
            options={[{ value: 'all', label: 'Any priority' }, ...Object.entries(PRIORITIES).map(([value, label]) => ({ value, label }))]}
          />
          <Select
            size="md"
            label="Sort tasks"
            value={sort}
            onChange={(v) => setParam('sort', v, 'due')}
            options={Object.entries(SORTS).map(([value, s]) => ({ value, label: s.label }))}
          />
        </div>
      </div>

      {error && <ErrorState title="Couldn't load tasks" message={error} onRetry={retry} />}
      <Panel>
        {!tasks && !error && <p className={styles.muted}>Loading tasks…</p>}
        {tasks && (
          <TaskListView
            tasks={visible}
            memberById={memberById}
            emptyText={
              tasks.length
                ? 'No tasks match these filters.'
                : can('tasks.create')
                  ? 'No tasks yet. Create the first one with New task.'
                  : 'No tasks yet.'
            }
          />
        )}
      </Panel>
    </div>
  );
}
