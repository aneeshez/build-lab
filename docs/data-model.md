# Build Lab data model

Team B (Sprint & Task Management), Day 6. The models are in `backend/core/models.py`; migration
`0003_teams_and_reviews` moves older databases to this design without losing data.

## Relationships

```mermaid
erDiagram
    USER ||--o{ TEAM : "mentors"
    TEAM ||--o{ USER : "has students"
    TEAM ||--|| PROJECT : "works on"
    PROJECT ||--o{ SPRINT : "is planned in"
    PROJECT ||--o{ TASK : "has"
    SPRINT |o--o{ TASK : "contains"
    USER |o--o{ TASK : "is assigned (current)"
    TASK ||--o{ TASK_ASSIGNMENT : "assignment history"
    TASK ||--o{ TASK_SUBMISSION : "submitted for review"
    TASK_SUBMISSION ||--o| REVIEW : "is decided by"
    USER ||--o{ REVIEW : "reviews (mentor)"
    TASK ||--o{ TASK_EVENT : "activity log"
```

In words:

- A **Team** has one **mentor** (a user with role mentor) and many **students**. The admin assigns mentors.
- Each Team works on exactly one **Project**; they share the same id (for example `attendance`).
- A Project has **Sprints** and **Tasks**. A task can be in a sprint, or in the backlog.
- A task has one **current assignee** (a student of the same team) and a history of **assignments**.
- Each time the student submits the task for review, a **submission** is recorded (attempt 1, 2, …).
- The mentor's decision on a submission is a **review**: approved, or returned with feedback.
- **TaskEvent** is the activity log shown on the task page (created, status, assigned, edited).

## Tables

| Model | Main fields | Notes |
| --- | --- | --- |
| **User** | `username`, `first_name`, `last_name`, `email`, `role` (admin / mentor / student), `title`, `team` → Team, `avatar_color`, `roll_no`, `phone` | Django user with a role. Admins can also open `/admin/` |
| **Team** | `id` (slug), `name`, `mentor` → User | `id` is the same as its project's id |
| **Project** | `id` (slug), `name`, `description`, `color`, `team` → Team (one-to-one) | `color` is the bar colour on the Overview |
| **Sprint** | `id` (`S-06`), `project` → Project, `name`, `goal`, `start_date`, `end_date`, `status` (planned / active / completed) | One active sprint per project |
| **Task** | `id` (`T-248`), `project`, `sprint` (optional), `title`, `description`, `status`, `priority`, `assignee` → User, `due_date`, `tag`, `blocked_reason`, `submitted_at`, `created_by`, `created_at`, `updated_at` | `assignee` is the current assignee |
| **TaskAssignment** | `task`, `student` (empty = unassigned), `assigned_by`, `assigned_at`, `note` | One row per (re)assignment |
| **TaskSubmission** | `task`, `student`, `attempt`, `note`, `link`, `submitted_at` | `attempt` is unique per task |
| **Review** | `submission` (one-to-one), `reviewer`, `decision` (approved / returned), `feedback`, `reviewed_at` | A returned review needs feedback |
| **TaskEvent** | `task`, `at`, `by`, `type`, `from_value`, `to_value`, `note` | Activity log |
| **CodeCounter** | `prefix` (`T-`, `S-`), `last` | Makes sure task and sprint codes are never reused |

Task statuses: `todo`, `in_progress`, `in_review`, `completed`, `blocked`. Who may move a task between them
is in `docs/workflow-rules.md` and `backend/core/workflow.py`.

## Database

SQLite by default (`backend/db.sqlite3`, nothing to install). To use PostgreSQL, install PostgreSQL, create
a database, then set these before running Django:

```powershell
$env:POSTGRES_DB = "buildlab"
$env:POSTGRES_USER = "postgres"
$env:POSTGRES_PASSWORD = "your password"
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py seed_demo --no-tasks
```

`POSTGRES_HOST` (default `localhost`) and `POSTGRES_PORT` (default `5432`) are optional. The PostgreSQL driver
(`psycopg`) is in `requirements.txt`.
