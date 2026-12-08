# Build Lab – frontend (Team B)

React + Vite frontend, styled with the Stagewise design system (Outfit font, dark theme only).

## Run

Start the Django backend first (see the README one folder up), then:

```
cd frontend
npm install
npm run dev        # http://localhost:5173
```

`/api/*` is forwarded to Django on `http://127.0.0.1:8000` (vite.config.js). All data comes from Django;
there is no sample data in the frontend any more.

## Structure

```
src/
  styles/tokens.css        every colour, gradient, radius, spacing and size from the design specs
  styles/global.css        base styles + shared type classes (t-page-title, t-subtitle, ...)
  config/                  app name, API URL, task statuses (keys, labels, colours) and priorities
  utils/dates.js           date helpers ("Today", "Tomorrow", "3 Dec", days from today)
  components/ui/           shared building blocks: Button, IconButton, Chip/StageChip/PriorityChip,
                           Avatar, Panel, PillTabs, StatCard, StatTile, ProgressBar, Select,
                           DonutChart, Logo, Table.module.css
  components/layout/       AppLayout (frame + sidebar), Sidebar, Topbar, PageHeader
  components/members/      MemberProfileHeader, ProgressOverview, CurrentStatus,
                           TaskTable, RecentTasks, MemberActivity
  pages/                   MemberDetailsPage (/members/:memberId), PlaceholderPage
  features/overview/       Coordinator's Overview (/overview, the home page)
  features/team-progress/  Team progress dashboard (/team-performance)
  features/my-tasks/       My tasks board (/my-tasks). Saves to the browser's localStorage for now.
  features/tasks/          Task list (/tasks), New task (/tasks/new), Task details (/tasks/:id)
  features/sprints/        Sprints list, details, create/edit (/sprints)
  features/projects/       Projects: admin assigns mentors; mentor and student see their project
  features/admin/          Users and roles (/admin/users)
  auth/                    signed-in user (useAuth), permission guard, role home redirect
  services/                API calls. api.js = the one fetch helper (login token, errors);
                           authService, taskService, sprintService, projectService, userService, ...
  pages/LoginPage.jsx      login screen
```

## Roles

Three roles, each with its own menu and home page (`src/config/permissions.js`):

| Role | Home | Can |
| --- | --- | --- |
| Admin | Overview | Assign mentors to teams, manage user roles, monitor all projects and tasks, reports |
| Mentor | Team progress | Manage their projects and sprints, create/assign/edit tasks, review: approve or return with feedback, track overdue and blocked work |
| Student | My tasks | See their project, sprint and tasks, start work, submit for review, read feedback, resubmit |

Log in with a demo account (see the main README). Pages, menus and buttons ask `can(permission)` from
`useAuth()` (`src/auth/AuthContext.jsx`); status buttons per role come from `src/config/workflow.js`.
Django enforces the same rules (`backend/core/workflow.py`), so hiding a button is never the only check.

Every page uses the same design system: CSS modules + the variables in `tokens.css`, the Outfit
font, and the shared components above. Don't hard-code colours; use the tokens.

Task statuses are the agreed set, the same on every page (`src/config/statuses.js`):
`todo`, `in_progress`, `in_review`, `completed`, `blocked`. Priorities: `high`, `medium`, `low`.

Every API endpoint is listed in [`../docs/task-api.md`](../docs/task-api.md).

Teammates adding a page: create it in `src/pages/` or `src/features/<name>/`, build it from
`components/ui` and `components/layout`, and replace its `PlaceholderPage` route in `src/App.jsx`.
