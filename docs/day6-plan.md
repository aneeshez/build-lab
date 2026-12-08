# Day 6 plan: Aneesh and Rintu working at the same time

Both of you (and your AI assistants) follow **this file**. The contract below is fixed for the day, so
nobody waits for the other. If something in it must change, agree it together first and edit this file.

## How we avoid conflicts

1. Each person works on **their own git branch** and **only edits their own files** (table below).
2. **Aneesh pushes the new models first** (about the first hour). Rintu starts on documents and Postman,
   then pulls Aneesh's branch before coding `workflow.py`.
3. At the end of the day each branch becomes a **pull request**; the other person reviews it, then we merge.

| Branch | Owner |
| --- | --- |
| `day6/models-and-apis` | Aneesh |
| `day6/workflow-docs-postman` | Rintu |

## File ownership (only edit your own files)

| Aneesh | Rintu |
| --- | --- |
| `backend/core/models.py` and `backend/core/migrations/` | `backend/core/workflow.py` |
| `backend/core/views.py`, `backend/core/urls.py` | `backend/core/tests_workflow.py` (new) |
| `backend/core/convert.py` | `docs/task-api.md` |
| `backend/core/management/commands/seed_demo.py` | `docs/workflow-rules.md` (new) |
| `backend/core/tests.py` | `docs/postman/` (new: collection + environment) |
| `backend/buildlab/settings.py` (PostgreSQL option) | `docs/frontend-api-map.md` (new) |
| `docs/data-model.md` (new: diagram + tables) | `frontend/src/config/workflow.js`, `frontend/src/features/tasks/components/StatusControl.jsx` |

---

## Contract 1: data model (Aneesh builds it)

```
Team 1 ── 1 Project            a team works on one project; same id (e.g. "attendance")
Team * ── 1 User (mentor)      each team has one mentor (role "mentor")
User (student) * ── 1 Team     a student belongs to one team
Project 1 ── * Sprint
Project 1 ── * Task            Task ── 0..1 Sprint (null = backlog)
Task 1 ── * TaskAssignment     every (re)assignment, newest = current
Task 1 ── * TaskSubmission     every time the student submits for review (attempt 1, 2, …)
TaskSubmission 1 ── 0..1 Review   the mentor's decision on that submission
Task 1 ── * TaskEvent          activity log (already exists)
```

| Model | Fields |
| --- | --- |
| **Team** (new) | `id` slug (same as its project), `name`, `mentor` → User (role mentor, nullable) |
| **Project** (changed) | `id`, `name`, `description`, `color`, `team` → Team (one-to-one, `related_name="project"`). **`mentor` and `team_name` move to Team.** |
| **User** (changed) | `team` → **Team** (was Project). `role`, `title`, `avatar_color`, `roll_no`, `phone` unchanged |
| **Sprint** | unchanged |
| **Task** | unchanged. `assignee` stays as "current assignee"; `submitted_at` stays |
| **TaskAssignment** (new) | `task`, `student` (nullable = unassigned), `assigned_by`, `assigned_at`, `note` |
| **TaskSubmission** (new) | `task`, `student`, `attempt` (1, 2, …), `note`, `link` (URL, optional), `submitted_at` |
| **Review** (new) | `submission` (one-to-one), `reviewer`, `decision` (`approved` / `returned`), `feedback`, `reviewed_at` |

**Query paths Rintu's code uses:** mentor of a task = `task.project.team.mentor`;
mentor's tasks = `Task.objects.filter(project__team__mentor=user)`; a student's team = `user.team_id`.

**The API stays the same for the frontend:** project JSON still has `teamName`, `mentorId`, `members`;
user JSON still has `teamId` (team id = project id). Existing screens keep working.

## Contract 2: new endpoints (Aneesh builds them, Rintu documents and tests them)

| Method | Path | Who | Request | Response |
| --- | --- | --- | --- | --- |
| POST | `/api/tasks/{id}/assign/` | mentor of the project | `{ "studentId": "ananya" \| null, "note": "" }` | `200` task |
| POST | `/api/tasks/{id}/submit/` | the assigned student | `{ "note": "", "link": "" }` | `201` `{ "submission": {…}, "task": {…} }` |
| POST | `/api/tasks/{id}/review/` | mentor of the project | `{ "decision": "approved" \| "returned", "feedback": "" }` | `201` `{ "review": {…}, "task": {…} }` |
| GET | `/api/tasks/{id}/submissions/` | mentor, assigned student, admin | — | `200` list of submissions, each with its `review` or `null` |

Submission JSON: `{ "id", "attempt", "studentId", "note", "link", "submittedAt", "review": { "decision", "feedback", "reviewerName", "reviewedAt" } | null }`

The existing `PATCH /api/tasks/{id}/` keeps working (the frontend uses it): `status: "in_review"` behaves like
`/submit/`, and a mentor's `completed` / `in_progress` from `in_review` behaves like `/review/`.

## Contract 3: workflow rules (Rintu builds them in `workflow.py`)

| From → To | Who may | Rule |
| --- | --- | --- |
| `todo → in_progress` | assigned student, mentor | — |
| `in_progress → in_review` | assigned student | task must have an assignee (this is "submit") |
| `in_review → completed` | mentor | review `approved` |
| `in_review → in_progress` | mentor | review `returned`; **feedback required** |
| `todo / in_progress / in_review → blocked` | assigned student, mentor | **reason required** |
| `blocked → in_progress` | assigned student, mentor | — |
| `completed → in_progress` | mentor | reopen |
| anything else | nobody | invalid transition |

**Errors:** a move that exists but not for this user → `403 {"detail": "…"}`. A move that doesn't exist →
`400 {"status": ["Can't move a task from To do to Completed."]}`. Missing feedback → `400 {"feedback": […]}`;
missing reason → `400 {"blockedReason": […]}`. Admin never changes tasks (403).

**Interface `views.py` calls (keep these names and signatures):**

```python
def actor_role(user, task) -> str | None          # "mentor", "student" (assigned), "admin" or None
def check_transition(user, task, new_status, *, feedback="", reason="") -> None
    # raises rest_framework.exceptions.PermissionDenied (403) or ValidationError (400) as above
def visible_projects(user); def visible_sprints(user); def visible_tasks(user)
def is_admin(user); def is_mentor_of(user, project)
```

---

## Prompt for Rintu's AI (copy everything inside the box)

```text
I'm Rintu, team lead of Team B (Build Lab, Django + React). Today I work in parallel with Aneesh.
Read docs/day6-plan.md first: it is the contract. Work on git branch day6/workflow-docs-postman and
ONLY edit the files listed under "Rintu" in that file. Do not touch models.py, views.py, urls.py,
convert.py, seed_demo.py, tests.py or settings.py; Aneesh owns them.

Do these in order:
1. docs/workflow-rules.md: the transition table from Contract 3, with who may make each move,
   required fields, and the exact error response for each invalid case. Plain language plus examples.
2. docs/postman/: a Postman collection (v2.1 JSON) and environment for http://127.0.0.1:8000.
   Login request saves the token to a variable; every other request sends "Authorization: Token {{token}}".
   Include every endpoint in docs/task-api.md and Contract 2, plus "should fail" requests
   (student approves own task -> 403, To do -> Completed -> 400, return without feedback -> 400,
   student opens another student's task -> 404). Add tests in Postman that check the status codes.
3. docs/task-api.md: for EVERY endpoint add method, path, required permission, request example,
   response example, and validation/error responses. Add the four new endpoints from Contract 2.
4. After Aneesh pushes the new models (git pull/merge his branch day6/models-and-apis):
   rewrite backend/core/workflow.py to the Contract 3 table and interface (check_transition,
   actor_role, visible_*), using the query paths in Contract 1 (project__team__mentor).
   Write backend/core/tests_workflow.py covering every allowed and every rejected move.
   Run: cd backend; .venv\Scripts\python manage.py test
5. frontend/src/config/workflow.js and features/tasks/components/StatusControl.jsx: mentors must only be
   offered moves allowed by Contract 3 (no To do -> Completed in the "set status" dropdown).
6. docs/frontend-api-map.md: a table of every frontend screen and the API endpoints it calls.
7. Commit, push, and open a pull request into main. Then demo the backend in Postman.
Permissions must be checked in the backend independently of the frontend.
```

## End of day

1. Aneesh opens a PR for `day6/models-and-apis`; Rintu reviews it.
2. Rintu opens a PR for `day6/workflow-docs-postman`; Aneesh reviews it.
3. Merge Aneesh's first, then Rintu's; run `python manage.py test` and the Postman collection on `main`.
4. Demo in Postman: log in, create, list, update, assign, submit, review (approve and return), and the "should fail" cases.
