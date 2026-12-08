import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarRange, ListChecks, Pencil, Plus, TrendingUp } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import { Avatar, Button, Chip, Field, Panel, ProgressBar, Select, TextArea, useToast } from '../../components/ui';
import table from '../../components/ui/Table.module.css';
import { useAuth } from '../../auth/AuthContext';
import { STATUSES } from '../../config/statuses';
import { listProjects, updateProject } from '../../services/projectService';
import { listSprints } from '../../services/sprintService';
import { listUsers } from '../../services/userService';
import { sprintDates, sprintTiming } from '../sprints/sprintUtils';
import NewProjectForm from './NewProjectForm';
import styles from './ProjectsPage.module.css';

const withTotals = (p) => {
  const total = STATUSES.reduce((sum, s) => sum + (p.counts?.[s.key] ?? 0), 0);
  const completed = p.counts?.completed ?? 0;
  return { ...p, total, completed, pct: total ? Math.round((completed / total) * 100) : 0 };
};

/** Admins: every project with its mentor (assign here). Mentors: their projects. Students: their project. */
export default function ProjectsPage() {
  const { user, can } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(null); // project id being saved
  const [editing, setEditing] = useState(null); // project id whose description is open
  const [draft, setDraft] = useState('');
  const [creating, setCreating] = useState(false); // admin: New project form open

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const projects = await listProjects();
      const [users, sprints] = await Promise.all([listUsers(), listSprints({ projectIds: projects.map((p) => p.id) })]);
      if (!cancelled) setData({ projects: projects.map(withTotals), users, sprints });
    })().catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [user]);

  const userById = useMemo(() => Object.fromEntries((data?.users ?? []).map((u) => [u.id, u])), [data]);
  const mentors = (data?.users ?? []).filter((u) => u.role === 'mentor');
  const toast = useToast();

  const patch = async (id, values) => {
    setSaving(id);
    try {
      const saved = withTotals(await updateProject(id, values));
      setData((d) => ({ ...d, projects: d.projects.map((p) => (p.id === id ? saved : p)) }));
      setEditing(null);
      toast.success(
        'mentorId' in values
          ? `${saved.name}: ${values.mentorId ? `mentor is now ${userById[values.mentorId]?.name}` : 'no mentor'}.`
          : 'Description saved.',
      );
    } catch (err) {
      toast.error(`Couldn't save ${id}. ${err.message}`);
    } finally {
      setSaving(null);
    }
  };

  const isAdmin = user.role === 'admin';
  const title = isAdmin ? 'Projects and mentors' : user.role === 'mentor' ? 'My projects' : 'My project';
  const subtitle = isAdmin
    ? 'Every final-year project. Create projects and assign a mentor to each team.'
    : user.role === 'mentor'
      ? 'The projects you mentor: their teams, current sprint and progress.'
      : 'Your team, your mentor and the sprint you are in.';

  return (
    <div className={styles.page}>
      <PageHeader
        title={title}
        subtitle={subtitle}
        action={
          isAdmin &&
          data &&
          !creating && (
            <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
              New project
            </Button>
          )
        }
      />

      {creating && (
        <Panel title="New project">
          <NewProjectForm
            mentors={mentors}
            onCancel={() => setCreating(false)}
            onCreated={(project) => {
              setData((d) => ({ ...d, projects: [...d.projects, withTotals(project)].sort((a, b) => a.name.localeCompare(b.name)) }));
              setCreating(false);
              toast.success(`${project.name} created. Add students to it from Users and roles.`);
            }}
          />
        </Panel>
      )}
      {error && (
        <Panel>
          <p className={styles.error}>{error}</p>
        </Panel>
      )}
      {!data && !error && (
        <Panel>
          <p className={styles.muted}>Loading projects…</p>
        </Panel>
      )}
      {data && !data.projects.length && (
        <Panel>
          <p className={styles.muted}>{isAdmin ? 'No projects yet. Create the first one with New project.' : "You aren't part of a project yet. Ask the admin to add you to one."}</p>
        </Panel>
      )}

      {data && isAdmin && data.projects.length > 0 && (
        <Panel title="Teams">
          <div className={table.scroll}>
            <table className={table.table} style={{ minWidth: 720 }}>
              <thead>
                <tr>
                  <th scope="col">Project</th>
                  <th scope="col" style={{ width: 260 }}>Mentor</th>
                  <th scope="col" className={table.num}>Students</th>
                  <th scope="col" style={{ width: '24%' }}>Progress</th>
                </tr>
              </thead>
              <tbody>
                {data.projects.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className={table.primary}>{p.name}</span>
                      <span className={table.secondary}>{p.teamName}</span>
                    </td>
                    <td>
                      {can('teams.assignMentor') ? (
                        <Select
                          size="md"
                          block
                          label={`Mentor for ${p.name}`}
                          value={p.mentorId ?? ''}
                          disabled={saving === p.id}
                          onChange={(id) => patch(p.id, { mentorId: id || null })}
                          options={[{ value: '', label: 'No mentor yet' }, ...mentors.map((m) => ({ value: m.id, label: m.name }))]}
                        />
                      ) : (
                        userById[p.mentorId]?.name ?? 'No mentor yet'
                      )}
                    </td>
                    <td className={table.num}>{p.members}</td>
                    <td>
                      <span className={styles.progressCell}>
                        <ProgressBar value={p.pct} label={`${p.name}: ${p.pct}% completed`} />
                        <span>{p.pct}%</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {data &&
        !isAdmin &&
        data.projects.map((p) => {
          const mentor = userById[p.mentorId];
          const students = data.users.filter((u) => u.role === 'student' && u.teamId === p.id);
          const sprint = data.sprints.find((s) => s.projectId === p.id && s.status === 'active');
          return (
            <Panel key={p.id} glow title={p.name}>
              <div className={styles.project}>
                <div className={styles.main}>
                  {editing === p.id ? (
                    <form
                      className={styles.editForm}
                      onSubmit={(e) => {
                        e.preventDefault();
                        patch(p.id, { description: draft.trim() });
                      }}
                    >
                      <Field id={`desc-${p.id}`} label="Project description">
                        <TextArea id={`desc-${p.id}`} rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
                      </Field>
                      <div className={styles.buttons}>
                        <Button type="submit" variant="primary" size="sm" disabled={saving === p.id}>
                          Save
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <p className={styles.description}>{p.description || 'No description yet.'}</p>
                  )}

                  <div className={styles.progress}>
                    <p>
                      <span>Overall progress</span>
                      <span>
                        {p.completed} of {p.total} tasks completed
                      </span>
                    </p>
                    <ProgressBar value={p.pct} label={`${p.pct}% completed`} />
                  </div>

                  <div className={styles.buttons}>
                    {user.role === 'mentor' && (
                      <>
                        <Link className={styles.linkButton} to="/team-performance">
                          <TrendingUp size={16} strokeWidth={1.8} aria-hidden="true" /> Team progress
                        </Link>
                        {can('projects.manageOwn') && editing !== p.id && (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Pencil}
                            onClick={() => {
                              setDraft(p.description ?? '');
                              setEditing(p.id);
                            }}
                          >
                            Edit description
                          </Button>
                        )}
                      </>
                    )}
                    <Link className={styles.linkButton} to="/sprints">
                      <CalendarRange size={16} strokeWidth={1.8} aria-hidden="true" /> Sprints
                    </Link>
                    <Link className={styles.linkButton} to={user.role === 'student' ? '/my-tasks' : '/tasks'}>
                      <ListChecks size={16} strokeWidth={1.8} aria-hidden="true" /> {user.role === 'student' ? 'My tasks' : 'Tasks'}
                    </Link>
                  </div>
                </div>

                <dl className={styles.side}>
                  <dt>Mentor</dt>
                  <dd>
                    {mentor ? (
                      <span className={styles.person}>
                        <Avatar name={mentor.name} size={36} color={mentor.avatarColor} />
                        <span>
                          {mentor.name}
                          <small>{mentor.email}</small>
                        </span>
                      </span>
                    ) : (
                      'No mentor yet'
                    )}
                  </dd>
                  <dt>Current sprint</dt>
                  <dd>
                    {sprint ? (
                      <Link to={`/sprints/${sprint.id}`}>
                        {sprint.name}, {sprintDates(sprint)} ({sprintTiming(sprint)})
                      </Link>
                    ) : (
                      'No active sprint'
                    )}
                  </dd>
                  <dt>Team ({students.length || p.members})</dt>
                  <dd className={styles.team}>
                    {students.length ? (
                      students.map((s) => (
                        <Chip key={s.id}>
                          {s.name}
                          {s.id === user.id ? ' (you)' : ''}
                        </Chip>
                      ))
                    ) : (
                      <span>{p.members} students</span>
                    )}
                  </dd>
                </dl>
              </div>
            </Panel>
          );
        })}
    </div>
  );
}
