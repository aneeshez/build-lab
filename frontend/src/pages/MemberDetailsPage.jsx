import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Undo2 } from 'lucide-react';
import Topbar from '../components/layout/Topbar';
import PageHeader from '../components/layout/PageHeader';
import { PillTabs } from '../components/ui';
import {
  CurrentStatus,
  MemberActivity,
  MemberProfileHeader,
  ProgressOverview,
  RecentTasks,
  TaskTable,
} from '../components/members';
import { Panel } from '../components/ui';
import { getMemberDetails } from '../services/memberService';
import { listTasks } from '../services/taskService';
import { countByStatus } from '../config/statuses';
import { daysFromToday, formatDue } from '../utils/dates';
import { useAuth } from '../auth/AuthContext';
import styles from './MemberDetailsPage.module.css';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'progress', label: 'Progress' },
  { key: 'activity', label: 'Activity' },
];

export default function MemberDetailsPage() {
  const { memberId } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const [data, setData] = useState(null);
  const [memberTasks, setMemberTasks] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    setMemberTasks(null);
    getMemberDetails(memberId)
      .then(async (result) => {
        if (cancelled) return;
        setData(result);
        // The member's tasks come from the shared task service, so they match the Tasks pages.
        if (result.member.username) {
          const tasks = await listTasks({ assigneeId: result.member.username });
          if (!cancelled) setMemberTasks(tasks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
        }
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [memberId]);

  // Task numbers: from the task service when available, else from the member details response.
  const tasks = memberTasks ?? data?.tasks ?? [];
  const counts = useMemo(() => (memberTasks ? countByStatus(memberTasks) : data?.progress.counts), [memberTasks, data]);
  const status = useMemo(() => {
    if (!data || !memberTasks) return data?.status;
    const open = memberTasks.filter((t) => t.status !== 'completed');
    const blocked = memberTasks.filter((t) => t.status === 'blocked').length;
    const lateTasks = open.filter((t) => t.dueDate && daysFromToday(t.dueDate) < 0).length;
    const next = open.map((t) => t.dueDate).filter(Boolean).sort()[0];
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const [state, message] = lateTasks
      ? ['behind', `${plural(lateTasks, 'late task')}. Check in with the student.`]
      : blocked
        ? ['at_risk', `${plural(blocked, 'blocked task')}. Help unblock ${blocked === 1 ? 'it' : 'them'}.`]
        : ['on_track', next ? `No late tasks. Next deadline is ${formatDue(next).toLowerCase()}.` : 'No late tasks.'];
    return { ...data.status, state, message, blocked, lateTasks };
  }, [data, memberTasks]);
  const openTask = (task) => navigate(`/tasks/${task.code ?? task.id}`);

  const handleAssignTask = () => navigate(`/tasks/new${data?.member.username ? `?assignee=${data.member.username}` : ''}`);

  return (
    <div className={styles.page}>
      <Topbar
        searchPlaceholder="Search members"
        searchValue={search}
        onSearchChange={setSearch}
        notifications={[
          status?.lateTasks && `${status.lateTasks} late task${status.lateTasks > 1 ? 's' : ''}.`,
          status?.blocked && `${status.blocked} blocked task${status.blocked > 1 ? 's' : ''}.`,
        ].filter(Boolean)}
      />

      <PageHeader
        title="Member details"
        subtitle="Progress and recent work for one team member"
        action={
          <Link to="/members" className={styles.back}>
            <Undo2 size={18} strokeWidth={1.8} aria-hidden="true" />
            Back to members
          </Link>
        }
      />

      {error && (
        <Panel>
          <p className={styles.message}>Couldn't load this member: {error}</p>
        </Panel>
      )}

      {!data && !error && (
        <Panel>
          <p className={styles.message}>Loading member…</p>
        </Panel>
      )}

      {data && (
        <>
          <MemberProfileHeader member={data.member} onAssignTask={can('tasks.assign') ? handleAssignTask : undefined} />

          <PillTabs tabs={TABS} active={tab} onChange={setTab} label="Member sections" />

          {tab === 'overview' && (
            <>
              <div className={styles.twoCol}>
                <ProgressOverview counts={counts} periodLabel={data.progress.period} />
                <CurrentStatus status={status} />
              </div>
              <RecentTasks tasks={tasks} onViewAll={() => setTab('tasks')} onTaskClick={openTask} />
            </>
          )}

          {tab === 'tasks' && (
            <Panel title={`All tasks (${tasks.length})`}>
              <TaskTable tasks={tasks} onTaskClick={openTask} />
            </Panel>
          )}

          {tab === 'progress' && (
            <div className={styles.twoCol}>
              <ProgressOverview counts={counts} periodLabel={data.progress.period} />
              <CurrentStatus status={status} />
            </div>
          )}

          {tab === 'activity' && <MemberActivity items={data.activity} />}
        </>
      )}
    </div>
  );
}
