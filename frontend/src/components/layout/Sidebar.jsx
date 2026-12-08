import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarRange,
  ChartNoAxesColumn,
  ChevronDown,
  Cog,
  LayoutGrid,
  Layers,
  ListChecks,
  LogOut,
  SquareKanban,
  TrendingUp,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { ROLES } from '../../config/permissions';
import { Avatar, Logo } from '../ui';
import styles from './Sidebar.module.css';

// Each role gets its own menu (matches the role-specific sidebars in the designs).
const NAV = {
  admin: [
    { to: '/overview', label: 'Overview', icon: LayoutGrid },
    { to: '/projects', label: 'Projects and mentors', icon: Layers },
    { to: '/tasks', label: 'All tasks', icon: ListChecks },
    { to: '/admin/users', label: 'Users and roles', icon: UserCog },
    { to: '/reports', label: 'Reports', icon: ChartNoAxesColumn },
  ],
  mentor: [
    { to: '/team-performance', label: 'Team progress', icon: TrendingUp },
    { to: '/sprints', label: 'Sprints', icon: CalendarRange },
    { to: '/tasks', label: 'Tasks', icon: ListChecks },
    { to: '/projects', label: 'My projects', icon: Layers },
  ],
  student: [
    { to: '/my-tasks', label: 'My tasks', icon: SquareKanban },
    { to: '/tasks', label: 'Task list', icon: ListChecks },
    { to: '/sprints', label: 'Sprints', icon: CalendarRange },
    { to: '/projects', label: 'My project', icon: Layers },
  ],
};

function NavItem({ to, label, icon: Icon }) {
  return (
    <NavLink to={to} className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>
      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );
}

/** The signed-in user, with a menu to sign out. */
function UserMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className={styles.userWrap} ref={ref}>
      {open && (
        <div className={styles.menu} role="menu">
          <p className={styles.menuTitle}>{user.email || user.id}</p>
          <button type="button" role="menuitem" onClick={onSignOut}>
            <LogOut size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      )}
      <button type="button" className={styles.user} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Avatar name={user.name} size={40} color={user.avatarColor} />
        <span className={styles.userText}>
          <span className={styles.userName}>{user.name}</span>
          <span className={styles.userRole}>
            {ROLES[user.role].label}
            {user.role === 'admin' && user.title ? `, ${user.title.toLowerCase()}` : ''}
          </span>
        </span>
        <ChevronDown size={17} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <Logo />
      </div>

      <nav className={styles.nav} aria-label="Main">
        {NAV[user.role].map((item) => (
          <NavItem key={item.to} {...item} />
        ))}
      </nav>

      <div className={styles.bottom}>
        <NavItem to="/settings" label="Settings" icon={Cog} />
        <UserMenu
          user={user}
          onSignOut={async () => {
            await logout();
            navigate('/');
          }}
        />
      </div>
    </aside>
  );
}
