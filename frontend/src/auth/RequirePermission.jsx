import { Link, Navigate } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader';
import { Panel } from '../components/ui';
import { HOME, ROLES } from '../config/permissions';
import { useAuth } from './AuthContext';

/** Shows the page only if the signed-in user has the permission; otherwise a "no access" message. */
export default function RequirePermission({ permission, children }) {
  const { user, can } = useAuth();
  if (can(permission)) return children;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingTop: 72 }}>
      <PageHeader title="No access" subtitle={`${ROLES[user.role].label} accounts can't open this page.`} />
      <Panel>
        <p style={{ color: 'var(--ink-secondary)' }}>
          Go back to <Link to={HOME[user.role]}>your home page</Link>, or ask an admin if you need access.
        </p>
      </Panel>
    </div>
  );
}

/** Sends the user to their role's home page. */
export function RoleHome() {
  const { user } = useAuth();
  return <Navigate to={HOME[user.role]} replace />;
}
