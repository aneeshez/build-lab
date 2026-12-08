// Who can do what. One table for the whole app: pages, menus and buttons all ask `can(user, permission)`.
// The backend must enforce the same rules; hiding a button is not security.

export const ROLES = {
  admin: { label: 'Admin' },
  mentor: { label: 'Mentor' },
  student: { label: 'Student' },
};

export const PERMISSIONS = {
  'overview.view': { label: 'See the overview of all projects', roles: ['admin'] },
  'projects.viewAll': { label: 'Monitor all projects', roles: ['admin'] },
  'projects.manageOwn': { label: 'Manage assigned projects', roles: ['mentor'] },
  'teams.assignMentor': { label: 'Assign mentors to teams', roles: ['admin'] },
  'users.manageRoles': { label: 'Manage user roles and permissions', roles: ['admin'] },
  'reports.view': { label: 'View reports and analytics', roles: ['admin'] },
  'progress.monitor': { label: 'Monitor student progress', roles: ['admin', 'mentor'] },
  'sprints.view': { label: 'View sprint details', roles: ['admin', 'mentor', 'student'] },
  'sprints.manage': { label: 'Create and manage sprints', roles: ['mentor'] },
  'tasks.viewAll': { label: 'Monitor all tasks', roles: ['admin'] },
  'tasks.viewProject': { label: "See every task in their projects", roles: ['mentor'] },
  'tasks.create': { label: 'Create tasks', roles: ['mentor'] },
  'tasks.assign': { label: 'Assign tasks to students', roles: ['mentor'] },
  'tasks.edit': { label: 'Edit tasks, priorities and due dates', roles: ['mentor'] },
  'tasks.delete': { label: 'Delete tasks', roles: ['mentor'] },
  'tasks.review': { label: 'Review, approve and return tasks with feedback', roles: ['mentor'] },
  'tasks.updateOwn': { label: 'Update the status of their own tasks and submit them for review', roles: ['student'] },
};

/** true if the user's role has the permission */
export const can = (user, permission) => !!user && (PERMISSIONS[permission]?.roles.includes(user.role) ?? false);

/** Where each role lands after signing in. */
export const HOME = {
  admin: '/overview',
  mentor: '/team-performance',
  student: '/my-tasks',
};
