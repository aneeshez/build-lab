import { useEffect, useMemo, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import Topbar from '../../components/layout/Topbar';
import PageHeader from '../../components/layout/PageHeader';
import { Avatar, Panel, PillTabs, Select } from '../../components/ui';
import table from '../../components/ui/Table.module.css';
import { useAuth } from '../../auth/AuthContext';
import { PERMISSIONS, ROLES } from '../../config/permissions';
import { listProjects } from '../../services/projectService';
import { listUsers, updateUserRole } from '../../services/userService';
import AddPersonForm from './AddPersonForm';

/** Admin: everyone's role, and what each role is allowed to do. */
export default function UsersRolesPage() {
  const { user: me, refreshUser } = useAuth();
  const [users, setUsers] = useState(null);
  const [projects, setProjects] = useState([]);
  const [role, setRole] = useState('all');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState(null);

  useEffect(() => {
    Promise.all([listUsers(), listProjects()])
      .then(([u, p]) => {
        setUsers(u);
        setProjects(p);
      })
      .catch((err) => setMessage({ error: true, text: err.message }));
  }, []);

  const projectName = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p.name])), [projects]);
  const workIn = (u) =>
    u.role === 'student'
      ? projectName[u.teamId] ?? 'No team'
      : u.role === 'mentor'
        ? projects.filter((p) => p.mentorId === u.id).map((p) => p.name).join(', ') || 'No team yet'
        : 'All projects';

  const q = query.trim().toLowerCase();
  const visible = (users ?? []).filter((u) => (role === 'all' || u.role === role) && (!q || `${u.name} ${u.email}`.toLowerCase().includes(q)));
  const count = (r) => (users ?? []).filter((u) => r === 'all' || u.role === r).length;

  const changeRole = async (u, next) => {
    if (next === u.role) return;
    const warn = u.role === 'mentor' && projects.some((p) => p.mentorId === u.id) ? ' Their teams will need a new mentor.' : '';
    if (!window.confirm(`Make ${u.name} ${ROLES[next].label.toLowerCase()}?${warn}`)) return;
    try {
      const saved = await updateUserRole(u.id, next);
      setUsers((list) => list.map((x) => (x.id === u.id ? saved : x)));
      setMessage({ text: `${u.name} is now ${ROLES[next].label.toLowerCase()}.` });
      refreshUser().catch(() => {});
    } catch (err) {
      setMessage({ error: true, text: err.message });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Topbar searchPlaceholder="Search people" searchValue={query} onSearchChange={setQuery} />
      <PageHeader title="Users and roles" subtitle="Add students, mentors and admins, and give each person the right role." />

      <PillTabs
        tabs={[{ key: 'all', label: `Everyone ${count('all')}` }, ...Object.entries(ROLES).map(([key, r]) => ({ key, label: `${r.label}s ${count(key)}` }))]}
        active={role}
        onChange={setRole}
        label="Filter by role"
      />

      <Panel title="Add a person">
        <AddPersonForm projects={projects} onAdded={(u) => setUsers((list) => [...(list ?? []), u])} />
      </Panel>

      <Panel title="People">
        {message && (
          <p role="status" style={{ marginBottom: 16, color: message.error ? 'var(--danger)' : 'var(--success)' }}>
            {message.text}
          </p>
        )}
        {!users ? (
          <p style={{ color: 'var(--ink-secondary)' }}>Loading people…</p>
        ) : (
          <div className={table.scroll}>
            <table className={table.table} style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col" style={{ width: 200 }}>Role</th>
                  <th scope="col">Works on</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Avatar name={u.name} size={40} color={u.avatarColor} />
                        <span>
                          <span className={table.primary}>
                            {u.name}
                            {u.id === me.id ? ' (you)' : ''}
                          </span>
                          <span className={table.secondary}>{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <Select
                        size="md"
                        block
                        label={`Role for ${u.name}`}
                        value={u.role}
                        disabled={u.id === me.id}
                        onChange={(next) => changeRole(u, next)}
                        options={Object.entries(ROLES).map(([value, r]) => ({ value, label: r.label }))}
                      />
                    </td>
                    <td>{workIn(u)}</td>
                  </tr>
                ))}
                {!visible.length && (
                  <tr>
                    <td colSpan={3} className={table.empty} style={{ textAlign: 'center' }}>
                      Nobody matches.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        <p style={{ marginTop: 12, fontSize: 13, color: 'var(--ink-muted)' }}>You can't change your own role, so the app always keeps an admin.</p>
      </Panel>

      <Panel title="What each role can do">
        <div className={table.scroll}>
          <table className={table.table} style={{ minWidth: 560 }}>
            <thead>
              <tr>
                <th scope="col">Permission</th>
                {Object.values(ROLES).map((r) => (
                  <th key={r.label} scope="col" style={{ width: 110, textAlign: 'center' }}>
                    {r.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(PERMISSIONS).map(([key, p]) => (
                <tr key={key}>
                  <td>{p.label}</td>
                  {Object.keys(ROLES).map((r) => (
                    <td key={r} style={{ textAlign: 'center' }}>
                      {p.roles.includes(r) ? (
                        <Check size={18} strokeWidth={1.8} aria-label="Allowed" style={{ color: 'var(--success)' }} />
                      ) : (
                        <Minus size={18} strokeWidth={1.8} aria-label="Not allowed" style={{ color: 'var(--ink-muted)' }} />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ marginTop: 12, fontSize: 13, color: 'var(--ink-muted)' }}>
          Permissions belong to roles, so changing someone's role changes what they can do. The same table lives in
          src/config/permissions.js and must be enforced by the Django API too.
        </p>
      </Panel>
    </div>
  );
}
