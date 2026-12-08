import { Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import LoginPage from './pages/LoginPage';
import AppLayout from './components/layout/AppLayout';
import RequirePermission, { RoleHome } from './auth/RequirePermission';
import MemberDetailsPage from './pages/MemberDetailsPage';
import PlaceholderPage from './pages/PlaceholderPage';
import TeamProgressView from './features/team-progress/TeamProgressView';
import MyTasks from './features/my-tasks/MyTasks';
import OverviewPage from './features/overview/OverviewPage';
import TaskListPage from './features/tasks/TaskListPage';
import TaskCreatePage from './features/tasks/TaskCreatePage';
import TaskDetailsPage from './features/tasks/TaskDetailsPage';
import SprintListPage from './features/sprints/SprintListPage';
import SprintDetailsPage from './features/sprints/SprintDetailsPage';
import SprintFormPage from './features/sprints/SprintFormPage';
import ProjectsPage from './features/projects/ProjectsPage';
import UsersRolesPage from './features/admin/UsersRolesPage';

// `need` = the permission a page requires (see src/config/permissions.js).
const guard = (need, page) => <RequirePermission permission={need}>{page}</RequirePermission>;

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return null; // checking the saved login
  if (!user) return <LoginPage />;

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<RoleHome />} />

        {/* Admin */}
        <Route path="overview" element={guard('overview.view', <OverviewPage />)} />
        <Route path="admin/users" element={guard('users.manageRoles', <UsersRolesPage />)} />
        <Route path="reports" element={guard('reports.view', <PlaceholderPage title="Reports" />)} />

        {/* Mentor (admins can look too) */}
        <Route path="team-performance" element={guard('progress.monitor', <TeamProgressView />)} />
        <Route path="members/:memberId" element={guard('progress.monitor', <MemberDetailsPage />)} />

        {/* Student */}
        <Route path="my-tasks" element={guard('tasks.updateOwn', <MyTasks />)} />

        {/* Everyone: each page shows what the role may see and do */}
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="tasks" element={<TaskListPage />} />
        <Route path="tasks/new" element={guard('tasks.create', <TaskCreatePage />)} />
        <Route path="tasks/:taskId" element={<TaskDetailsPage />} />
        <Route path="sprints" element={guard('sprints.view', <SprintListPage />)} />
        <Route path="sprints/new" element={guard('sprints.manage', <SprintFormPage />)} />
        <Route path="sprints/:sprintId" element={guard('sprints.view', <SprintDetailsPage />)} />
        <Route path="sprints/:sprintId/edit" element={guard('sprints.manage', <SprintFormPage />)} />

        <Route path="settings" element={<PlaceholderPage title="Settings" />} />
        <Route path="*" element={<PlaceholderPage title="Page not found" />} />
      </Route>
    </Routes>
  );
}
