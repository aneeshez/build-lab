import { useEffect, useMemo, useState } from 'react';
import Topbar from '../../components/layout/Topbar';
import PageHeader from '../../components/layout/PageHeader';
import { ErrorState, Panel, Select, useToast } from '../../components/ui';
import { ProgressOverview } from '../../components/members';
import { useAuth } from '../../auth/AuthContext';
import { countByStatus } from '../../config/statuses';
import { listProjects } from '../../services/projectService';
import { listUsers } from '../../services/userService';
import { listMembers, listTasks, updateTask } from '../../services/taskService';
import TaskStatsRow from './components/TaskStatsRow';
import TeamMembersTable from './components/TeamMembersTable';
import PendingReviewsCard from './components/PendingReviewsCard';
import OverdueBlockedCard from './components/OverdueBlockedCard';
import UpcomingDeadlinesCard from './components/UpcomingDeadlinesCard';

import styles from './TeamProgressView.module.css';

/** A team's progress. Mentors see their project; admins can pick any project. */
export default function TeamProgressView() {
  const { user, can } = useAuth();
  const [projects, setProjects] = useState(null);
  const [projectId, setProjectId] = useState(null);
  const [mentorName, setMentorName] = useState({});
  const [tasks, setTasks] = useState(null);
  const [members, setMembers] = useState([]);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setError(null);
    setAttempt((a) => a + 1);
  };
  const toast = useToast();
  const [returnedNow, setReturnedNow] = useState(0); // returns made on this page since it opened
  const [query, setQuery] = useState('');
  const [showAllMembers, setShowAllMembers] = useState(false);

  // Which projects this user may look at.
  useEffect(() => {
    let cancelled = false;
    Promise.all([listProjects(), listUsers({ role: 'mentor' })])
      .then(([p, mentors]) => {
        if (cancelled) return;
        setProjects(p);
        setMentorName(Object.fromEntries(mentors.map((m) => [m.id, m.name])));
        setProjectId((current) => (p.some((x) => x.id === current) ? current : p[0]?.id ?? null));
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [user, attempt]);

  // That project's tasks and students.
  useEffect(() => {
    if (!projectId) return undefined;
    let cancelled = false;
    setTasks(null);
    Promise.all([listTasks({ projectId }), listMembers(projectId)])
      .then(([t, m]) => {
        if (cancelled) return;
        setTasks(t);
        setMembers(m);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [projectId, attempt]);

  const project = projects?.find((p) => p.id === projectId);
  const memberById = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members]);
  const allTasks = tasks ?? [];

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allTasks;
    return allTasks.filter((t) => `${t.title} ${t.id} ${memberById[t.assigneeId]?.name ?? ''}`.toLowerCase().includes(q));
  }, [allTasks, query, memberById]);

  const counts = useMemo(() => countByStatus(allTasks), [allTasks]);

  // Approve: In review -> Completed. Return: back to In progress, with the mentor's feedback.
  const handleReview = async (taskId, action, note) => {
    const status = action === 'approve' ? 'completed' : 'in_progress';
    try {
      const updated = await updateTask(taskId, { status }, note);
      setTasks((list) => list.map((t) => (t.id === taskId ? updated : t)));
      if (action === 'return') setReturnedNow((n) => n + 1);
      toast.success(
        action === 'approve'
          ? `Approved. ${taskId} is completed.`
          : `${taskId} returned to ${memberById[updated.assigneeId]?.name ?? 'the student'} with your feedback.`,
      );
    } catch (err) {
      toast.error(`Couldn't ${action === 'approve' ? 'approve' : 'return'} ${taskId}. ${err.message}`);
    }
  };

  const reviewCount = counts.in_review ?? 0;

  return (
    <div className={styles.page}>
      <Topbar
        searchPlaceholder="Search tasks or members"
        searchValue={query}
        onSearchChange={setQuery}
        notifications={reviewCount ? [`${reviewCount} task${reviewCount > 1 ? 's are' : ' is'} waiting for review.`] : []}
      >
        {projects?.length > 1 && (
          <Select label="Project" value={projectId ?? ''} onChange={setProjectId} options={projects.map((p) => ({ value: p.id, label: p.name }))} />
        )}
      </Topbar>

      <PageHeader
        title="Team progress"
        subtitle={project ? `${project.name} team, mentor ${mentorName[project.mentorId] ?? 'not assigned yet'}` : ' '}
      />

      {error && <ErrorState title="Couldn't load team progress" message={error} onRetry={retry} />}
      {projects && !projects.length && (
        <Panel>
          <p style={{ color: 'var(--ink-secondary)' }}>You aren't mentoring a project yet. The admin assigns mentors to teams.</p>
        </Panel>
      )}
      {projectId && !tasks && !error && (
        <Panel>
          <p style={{ color: 'var(--ink-secondary)' }}>Loading tasks…</p>
        </Panel>
      )}

      {tasks && (
        <>
          <TaskStatsRow tasks={allTasks} sentBack={(project?.sentBack ?? 0) + returnedNow} />

          <div className={styles.twoCol}>
            <ProgressOverview title="Task status" counts={counts} periodLabel="This term" />
            <TeamMembersTable
              members={members}
              tasks={allTasks}
              query={query}
              expanded={showAllMembers}
              onToggle={() => setShowAllMembers((v) => !v)}
            />
          </div>

          <div className={styles.twoCol}>
            <PendingReviewsCard tasks={allTasks} memberById={memberById} onReview={handleReview} canReview={can('tasks.review')} />
            <OverdueBlockedCard tasks={allTasks} memberById={memberById} />
          </div>

          <UpcomingDeadlinesCard tasks={filteredTasks} memberById={memberById} />
        </>
      )}
    </div>
  );
}
