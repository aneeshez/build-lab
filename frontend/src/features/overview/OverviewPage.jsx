import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers, UserRound, Users } from 'lucide-react';
import Topbar from '../../components/layout/Topbar';
import PageHeader from '../../components/layout/PageHeader';
import { ErrorState, Panel, StatCard } from '../../components/ui';
import { ProgressOverview } from '../../components/members';
import { STATUSES } from '../../config/statuses';
import { daysFromToday } from '../../utils/dates';
import { getOverview } from '../../services/overviewService';
import OverallProgressCard from './components/OverallProgressCard';
import ProjectProgressPanel from './components/ProjectProgressPanel';
import TeamProgressTable from './components/TeamProgressTable';
import TeamLeadsPanel from './components/TeamLeadsPanel';
import styles from './OverviewPage.module.css';

/** Coordinator's home page: every project, team and status at a glance. */
export default function OverviewPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setError(null);
    setAttempt((a) => a + 1);
  };
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    getOverview()
      .then((overview) => {
        if (cancelled) return;
        setData({ ...overview, projects: overview.projects.map((p) => ({ ...p, lead: p.mentor ?? { name: 'No mentor yet', avatarColor: 1 } })) });
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Add totals to each project (tasks, completed, % completed).
  const projects = useMemo(
    () =>
      (data?.projects ?? []).map((p) => {
        const total = STATUSES.reduce((sum, s) => sum + (p.counts[s.key] ?? 0), 0);
        const completed = p.counts.completed ?? 0;
        return { ...p, total, completed, pct: total ? Math.round((completed / total) * 100) : 0 };
      }),
    [data],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => `${p.name} ${p.teamName} ${p.lead.name}`.toLowerCase().includes(q));
  }, [projects, query]);

  // Totals across all projects (not affected by the search).
  const statusCounts = Object.fromEntries(
    STATUSES.map((s) => [s.key, projects.reduce((sum, p) => sum + (p.counts[s.key] ?? 0), 0)]),
  );
  const totalTasks = projects.reduce((sum, p) => sum + p.total, 0);
  const completedTasks = statusCounts.completed ?? 0;
  const students = projects.reduce((sum, p) => sum + p.members, 0);
  const threshold = data?.behindThreshold ?? 20;
  const behind = projects.filter((p) => p.pct < threshold);
  const weeksToReview = data?.reviewDate ? Math.round(daysFromToday(data.reviewDate) / 7) : 0;

  return (
    <div className={styles.page}>
      <Topbar
        searchPlaceholder="Search projects, teams or students"
        searchValue={query}
        onSearchChange={setQuery}
        notifications={
          behind.length ? [`${behind.length} project${behind.length > 1 ? 's are' : ' is'} below ${threshold}% completed.`] : []
        }
      />

      <PageHeader title="Overview" subtitle={data?.batch} />

      {error && <ErrorState title="Couldn't load the overview" message={error} onRetry={retry} />}
      {!data && !error && (
        <Panel>
          <p className={styles.message}>Loading overview…</p>
        </Panel>
      )}

      {data && (
        <>
          <section className={styles.stats} aria-label="Summary">
            <StatCard
              icon={Layers}
              tone="plum"
              badge={behind.length ? `${behind.length} behind` : 'All on track'}
              badgeTone={behind.length ? 'danger' : 'success'}
              label="Projects"
              value={projects.length}
            />
            <StatCard icon={Users} tone="violet" badge={`${projects.filter((p) => p.mentorId).length} mentored`} label="Teams" value={projects.length} />
            <StatCard icon={UserRound} tone="green" badge={`in ${projects.length} teams`} label="Students" value={students} />
            <OverallProgressCard completed={completedTasks} total={totalTasks} />
          </section>

          <div className={styles.twoCol}>
            <ProjectProgressPanel projects={visible} threshold={threshold} weeksToReview={weeksToReview} />
            <ProgressOverview title="Task status, all projects" counts={statusCounts} center="total" periodLabel={null} />
          </div>

          <div className={styles.teamsRow}>
            <TeamProgressTable projects={visible} onSeeAll={() => navigate('/team-performance')} />
            <TeamLeadsPanel projects={visible} onManage={() => navigate('/projects')} />
          </div>
        </>
      )}
    </div>
  );
}
