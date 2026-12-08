# Build Lab (Team B: Sprint and task management)

React frontend + Django backend. Admins, mentors and students log in and work on project tasks.

```
Build-lab/
  backend/    Django + Django REST Framework, SQLite database      http://127.0.0.1:8000
  frontend/   React + Vite (Stagewise design)                       http://localhost:5173
  docs/       task-api.md (API), data-model.md (tables and relationships), day6-plan.md
```

## Run it (two terminals)

**1. Backend** (first time: create the environment, install, build the database, add demo data)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py seed_demo
.venv\Scripts\python manage.py runserver
```

After the first time, only `.venv\Scripts\python manage.py runserver` is needed.

**2. Frontend**

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and log in. Vite forwards `/api` to Django, so both must be running.

**Database:** SQLite by default; set `POSTGRES_DB` (and user/password) to use PostgreSQL.
See [docs/data-model.md](docs/data-model.md).

## Demo accounts

`seed_demo` creates 34 users, 6 projects, 3 sprints and 145 tasks. Every password is `buildlab123`.

| Role | Username | Lands on |
| --- | --- | --- |
| Admin | `meera` | Overview |
| Mentor | `rahul` (Campus attendance app) | Team progress |
| Student | `ananya` (Campus attendance app) | My tasks |

Start again from clean demo data: `.venv\Scripts\python manage.py seed_demo --reset`
(add `--no-tasks` to get only the users and projects, with no sprints or tasks)

## Creating students, mentors and admins

- **In the app:** log in as an admin, open **Users and roles**, fill in **Add a person**.
- **Django admin:** http://127.0.0.1:8000/admin/ (log in as an admin) → Users → Add.
- **First admin on an empty database:** `.venv\Scripts\python manage.py createsuperuser` (gets the admin role).

## Who can do what

| Role | Can |
| --- | --- |
| Admin | Create projects, assign mentors to teams, add people and change roles, watch every project and task, reports |
| Mentor | Plan sprints, create/assign/edit tasks, set priority and due dates, approve, or return with feedback, track overdue and blocked work |
| Student | See their project, sprint and tasks; start, block, submit for review; read feedback; resubmit |

The rules live in `backend/core/workflow.py` (enforced by the API) and are mirrored in
`frontend/src/config/permissions.js` and `workflow.js` (which buttons to show).

## Tests

```powershell
cd backend
.venv\Scripts\python manage.py test
```

23 tests cover login, who sees which tasks, creating and assigning, the student's moves,
return with feedback, resubmit and approve, blocking, sprints, projects, and adding people.
