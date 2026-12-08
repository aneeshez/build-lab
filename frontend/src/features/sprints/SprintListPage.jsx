import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import { Button, Chip, ErrorState, Panel, ProgressBar } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { listProjects } from '../../services/projectService';
import { listSprints } from '../../services/sprintService';
import { SPRINT_STATUS, sortSprints, sprintDates, sprintTiming } from './sprintUtils';
import styles from './Sprints.module.css';

/** Sprints in the user's projects. Mentors can create them; everyone can open the details. */
export default function SprintListPage() {
  const navigate = useNavigate();
  const { user, can } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setError(null);
    setAttempt((a) => a + 1);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const projects = await listProjects();
      const projectIds = projects.map((p) => p.id);
      const sprints = await listSprints({ projectIds });
      if (!cancelled) setData({ projects, sprints: sortSprints(sprints) });
    })().catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [user, attempt]);

  const projectName = useMemo(() => Object.fromEntries((data?.projects ?? []).map((p) => [p.id, p.name])), [data]);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Sprints"
        subtitle={
          can('sprints.manage')
            ? 'Plan the work in short sprints: set a goal and dates, then add tasks.'
            : 'What your team is working on now, and what comes next.'
        }
        action={
          can('sprints.manage') && (
            <Button variant="primary" icon={Plus} onClick={() => navigate('/sprints/new')}>
              New sprint
            </Button>
          )
        }
      />

      {error && <ErrorState title="Couldn't load sprints" message={error} onRetry={retry} />}
      {!data && !error && (
        <Panel>
          <p className={styles.muted}>Loading sprints…</p>
        </Panel>
      )}
      {data && !data.sprints.length && (
        <Panel>
          <p className={styles.muted}>{can('sprints.manage') ? 'No sprints yet. Plan the first one with New sprint.' : 'No sprints yet. Your mentor plans them.'}</p>
        </Panel>
      )}

      {data && data.sprints.length > 0 && (
        <div className={styles.grid}>
          {data.sprints.map((s) => {
            const total = Object.values(s.counts).reduce((a, b) => a + b, 0);
            const done = s.counts.completed;
            const pct = total ? Math.round((done / total) * 100) : 0;
            return (
              <Link key={s.id} to={`/sprints/${s.id}`} className={`${styles.card} ${s.status === 'active' ? styles.active : ''}`}>
                <div className={styles.cardTop}>
                  <span className={styles.cardName}>{s.name}</span>
                  <Chip tone={SPRINT_STATUS[s.status].tone}>{SPRINT_STATUS[s.status].label}</Chip>
                </div>
                <p className={styles.cardMeta}>
                  {sprintDates(s)} · {sprintTiming(s)}
                  {data.projects.length > 1 && ` · ${projectName[s.projectId]}`}
                </p>
                <p className={styles.goal}>{s.goal || 'No goal set.'}</p>
                <div className={styles.progressRow}>
                  <ProgressBar value={pct} label={`${s.name}: ${pct}% completed`} />
                  <span>
                    {done} of {total} done
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
