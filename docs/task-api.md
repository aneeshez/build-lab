# Build Lab API contract

Team B (Sprint & Task Management) · for review with the backend/integration team

Django REST Framework, in `backend/core/`. Every path starts with `/api/`. JSON keys are camelCase.
All examples below are real responses from the running backend.

**Login:** `POST /api/auth/login/` with `{ "username", "password" }` (username or college email) returns
`{ "token", "user" }`. Send the token on every other request: `Authorization: Token <token>`.

## 1. Task data structure

| Field | Type | Who sets it | Rules |
| --- | --- | --- | --- |
| `id` | string | server | Readable code, e.g. `"T-247"`. Unique; never reused, even after a delete. |
| `projectId` | string | mentor (create only) | The project (team) the task belongs to |
| `sprintId` | string or null | mentor | Must be a sprint of the same project. `null` = backlog |
| `title` | string | mentor | Required, 1–120 characters |
| `description` | string | mentor | Optional, plain text |
| `status` | enum | mentor, assigned student | `todo` · `in_progress` · `in_review` · `completed` · `blocked`. A new task starts as `todo`, `in_progress` or `blocked`; after that only the moves in [workflow-rules.md](workflow-rules.md) are allowed |
| `priority` | enum | mentor | `high` · `medium` · `low` (default `medium`) |
| `assigneeId` | string or null | mentor | Username of a **student in the same project team**. `null` = unassigned |
| `dueDate` | string or null | mentor | `YYYY-MM-DD`. Can't be in the past when creating |
| `tag` | string | mentor | Frontend, Backend, Database, Docs, DevOps, Testing |
| `blockedReason` | string | mentor, assigned student | Required when `status` is `blocked`; cleared when it leaves `blocked` |
| `submittedAt` | datetime or null | server | Set when the task enters `in_review` |
| `createdBy` | string | server | Name of the mentor who created it |
| `createdAt`, `updatedAt` | datetime | server | ISO 8601 in UTC (`+00:00`); the frontend shows local time |
| `history` | list | server | Every change, oldest first (see below) |

**History entry:** `{ "at", "by" (name), "type", "from", "to", "note" }`

| `type` | `from` / `to` | `note` |
| --- | --- | --- |
| `created` | – / first status | – |
| `assigned` | old / new assignee username (null = nobody) | – |
| `status` | old / new status | Mentor feedback when returning (`in_review → in_progress`), or the block reason |
| `edited` | – | Comma-separated fields that changed, e.g. `"priority, dueDate"` |

**Mentor feedback** = the `note` on the latest `status` entry from `in_review` to `in_progress`.

## 2. Who may do what

| Role | Sees | May change |
| --- | --- | --- |
| Admin | All tasks | Nothing on tasks (read only) |
| Mentor | Tasks in projects where they are the mentor | Create, edit, assign, delete. Status: start, approve, return with feedback, block, unblock, reopen |
| Student | Only tasks assigned to them | `status` only: start, submit for review, block (with a reason), unblock |

The full transition table (which status can move to which, and who may make each move) is in
[workflow-rules.md](workflow-rules.md) and is enforced by `backend/core/workflow.py`. A move that doesn't exist
answers **400**; a move that exists but not for this user answers **403**.

## 3. Task list

`GET /api/tasks/`

| Query parameter | Example | Meaning |
| --- | --- | --- |
| `status` | `in_progress` | One status |
| `priority` | `high` | One priority |
| `assignee` | `ananya` or `unassigned` | Assigned to that student, or to nobody |
| `sprint` | `S-06` | In that sprint |
| `project` | `attendance` | In that project |
| `search` | `export` | Title, code, description or tag contains the text |

The server only returns tasks the user may see, so a student's list is always their own tasks.

**Response `200`:** an array of task objects (same shape as in Create task below), newest change first.

```json
[
  { "id": "T-247", "projectId": "attendance", "sprintId": null, "title": "Attendance export filters",
    "status": "in_progress", "priority": "medium", "assigneeId": "ananya", "dueDate": "2026-12-14",
    "tag": "Frontend", "blockedReason": "", "submittedAt": "2026-12-07T05:22:18.325385+00:00",
    "createdBy": "Rahul Menon", "createdAt": "…", "updatedAt": "…", "description": "…", "history": [ … ] }
]
```

## 4. Create task

`POST /api/tasks/` (mentor of the project)

**Request**

```json
{
  "projectId": "attendance",
  "title": "Attendance export filters",
  "description": "Filter by class and date range.",
  "assigneeId": "ananya",
  "priority": "high",
  "dueDate": "2026-12-12",
  "tag": "Frontend",
  "sprintId": null
}
```

Only `projectId` and `title` are required. `status` defaults to `todo`.

**Response `201`**

```json
{
  "id": "T-247",
  "projectId": "attendance",
  "sprintId": null,
  "title": "Attendance export filters",
  "description": "Filter by class and date range.",
  "status": "todo",
  "priority": "high",
  "assigneeId": "ananya",
  "dueDate": "2026-12-12",
  "tag": "Frontend",
  "blockedReason": "",
  "submittedAt": null,
  "createdBy": "Rahul Menon",
  "createdAt": "2026-12-07T05:22:18.287411+00:00",
  "updatedAt": "2026-12-07T05:22:18.304416+00:00",
  "history": [
    { "at": "2026-12-07T05:22:18.309270+00:00", "by": "Rahul Menon", "type": "created", "from": null, "to": "todo", "note": null },
    { "at": "2026-12-07T05:22:18.309813+00:00", "by": "Rahul Menon", "type": "assigned", "from": null, "to": "ananya", "note": null }
  ]
}
```

**Response `400`** (validation, one message per field)

```json
{
  "title": ["Give the task a title."],
  "dueDate": ["The due date can't be in the past."],
  "assigneeId": ["Pick a student from this team."]
}
```

## 5. Update task

`PATCH /api/tasks/{id}/`. Send only the fields that change, plus an optional `note`.
**Response `200`** is the whole updated task (same shape as above), with a new `history` entry.

| What | Request body |
| --- | --- |
| Edit (mentor) | `{ "priority": "medium", "dueDate": "2026-12-14" }` → history `edited`, note `"priority, dueDate"` |
| Assign (mentor) | `{ "assigneeId": "karthik" }` or `{ "assigneeId": null }` |
| Start (student) | `{ "status": "in_progress" }` |
| Submit / resubmit (student) | `{ "status": "in_review" }` → sets `submittedAt` |
| Approve (mentor) | `{ "status": "completed" }` |
| Return with feedback (mentor) | `{ "status": "in_progress", "note": "Add a date filter." }` |
| Block | `{ "status": "blocked", "blockedReason": "Waiting for the holiday list", "note": "Waiting for the holiday list" }` |
| Unblock | `{ "status": "in_progress" }` |

**Response `400`** (returning without feedback)

```json
{ "feedback": ["Write feedback for the student: what needs fixing?"] }
```

**Response `400`** (a move that doesn't exist, e.g. To do → Completed)

```json
{ "status": ["Can't move a task from To do to Completed."] }
```

**Response `403`** (the move exists, but not for this user)

```json
{ "detail": "Only the mentor can approve work in review." }
```

Other 403 messages: "Only the mentor can return work with feedback.", "Only the mentor can reopen a completed task.",
"Only the student this task is assigned to can submit it for review.", "Admins can view tasks but not change them."

## 6. Other task calls

| Call | Response |
| --- | --- |
| `GET /api/tasks/{id}/` | `200` task, or `404` if it doesn't exist or the user may not see it |
| `DELETE /api/tasks/{id}/` (mentor) | `204` no body |

**Response `404`**

```json
{ "detail": "No Task matches the given query." }
```

## 7. Errors in general

| Status | When | Body |
| --- | --- | --- |
| `400` | A field is wrong | `{ "field": ["message"] }`; the frontend shows each message next to its field |
| `401` | Not logged in, or the token is no longer valid | `{ "detail": "…" }`; the frontend goes back to the login page |
| `403` | Logged in but not allowed | `{ "detail": "why" }`; shown as an error message |
| `404` | Not found, or not yours to see | `{ "detail": "…" }` |

## 8. Every endpoint

Each endpoint below lists who may call it, the request, a real response and its errors. All paths start with
`/api/`. Every call except login needs `Authorization: Token <token>`; without it the answer is
`401 {"detail": "Authentication credentials were not provided."}`.

### 8.1 Log in · `POST /api/auth/login/`

- **Who:** anyone. `username` can also be the college email.
- **Request:** `{ "username": "ananya", "password": "buildlab123" }`
- **Response `200`:**

```json
{ "token": "6636c322…", "user": { "id": "ananya", "name": "Ananya Iyer", "email": "ananya@college.edu.in",
  "role": "student", "title": "Frontend", "teamId": "attendance", "avatarColor": 1 } }
```

- **Errors:** `400 {"detail": "Wrong username or password."}`

### 8.2 Log out · `POST /api/auth/logout/`

- **Who:** logged in. Deletes the token. **Response `204`**, no body.

### 8.3 Who am I · `GET /api/me/`

- **Who:** logged in. **Response `200`:** the user object (as in login).

### 8.4 Users · `GET /api/users/`, `POST /api/users/`, `PATCH /api/users/{username}/`

- **List (logged in).** Query: `role`, `team`. Response `200`: list of user objects.
- **Create (admin only).** Request: `{ "name", "username", "email", "role", "teamId", "title", "password" }`.
  Response `201`: the new user.
- **Change (admin only).** Request: `{ "role" }`, `{ "teamId" }` or `{ "title" }`. Response `200`: the user.
- **Errors:**

```json
{ "username": ["That username is taken."], "name": ["Enter their name."], "password": ["Use at least 8 characters."] }
```

  `403` "Only an admin can add people." / "Only an admin can change roles." / "You can't change your own role."

### 8.5 Projects · `GET /api/projects/`, `POST /api/projects/`, `GET` and `PATCH /api/projects/{id}/`

- **List (logged in):** only the projects the user works in (admin: all; mentor: theirs; student: their team's).
  Query: `mentor`.
- **Response `200`:**

```json
[{ "id": "attendance", "name": "Campus attendance app", "teamName": "Attendance app", "mentorId": "rahul",
   "members": 4, "sentBack": 3, "color": "var(--accent)", "description": "…",
   "counts": { "todo": 0, "in_progress": 0, "in_review": 2, "completed": 3, "blocked": 0 } }]
```

- **Create (admin only):** `{ "name", "teamName", "mentorId", "description", "color" }` → `201` project.
  Creates the team too; `id` is made from the team name.
- **Change:** admin sends `{ "mentorId" }` (assign the team's mentor); the project's mentor sends `{ "description" }`.
- **Errors:** `400` name empty or already used, `{"mentorId": ["Pick a mentor."]}`; `403` for anyone else; `404` if not visible.

### 8.6 Sprints · `GET /api/sprints/`, `POST /api/sprints/`, `GET` and `PATCH /api/sprints/{id}/`

- **List (logged in):** sprints of the user's projects. Query: `project` (comma-separated).
- **Create or change (the project's mentor):** `{ "projectId", "name", "goal", "startDate", "endDate", "status" }`.
  Setting `status: "active"` completes the project's other active sprint.
- **Response:** `{ "id": "S-06", "projectId", "name", "goal", "startDate", "endDate", "status", "counts" }`.
- **Errors:** `400 {"endDate": ["The end date must be after the start date."]}`, name or dates missing;
  `403` "Only the project's mentor can plan sprints."

### 8.7 Tasks · list, create, view, update, delete

See sections 3 to 6 above: `GET /api/tasks/`, `POST /api/tasks/`, `GET`, `PATCH` and `DELETE /api/tasks/{id}/`.

### 8.8 Assign a task · `POST /api/tasks/{id}/assign/`

- **Who:** the mentor of the task's project.
- **Request:** `{ "studentId": "karthik", "note": "Karthik knows the export code" }`; `"studentId": null` unassigns.
- **Response `200`:** the whole task; the newest history line is the assignment:

```json
{ "id": "T-105", "status": "todo", "assigneeId": "karthik", "…": "…",
  "history": [{ "by": "Rahul Menon", "type": "assigned", "from": "ananya", "to": "karthik", "note": null }] }
```

- **Errors:** `400 {"studentId": ["Pick a student from this team."]}`;
  `403` "Only the project's mentor can assign tasks."; `404` if the user can't see the task.

### 8.9 Submit for review · `POST /api/tasks/{id}/submit/`

- **Who:** the student the task is assigned to. The task must be **In progress**.
- **Request:** `{ "note": "Export works for all classes.", "link": "https://github.com/aneeshez/build-lab/pull/3" }`
  (both optional).
- **Response `201`:** the new submission and the task (now `in_review`):

```json
{ "submission": { "id": 7, "attempt": 1, "studentId": "ananya", "note": "Export works for all classes.",
                  "link": "https://github.com/aneeshez/build-lab/pull/3", "submittedAt": "2026-12-09T04:42:45+00:00",
                  "review": null },
  "task": { "id": "T-105", "status": "in_review", "…": "the whole task" } }
```

- **Errors:**
  `400 {"status": ["Can't move a task from To do to In review."]}` (start it first),
  `400 {"link": ["Use a full web address, starting with https://"]}`,
  `403` "Only the student this task is assigned to can submit it.", `404` if the user can't see the task.

### 8.10 Review · `POST /api/tasks/{id}/review/`

- **Who:** the mentor of the task's project. The task must be **In review**.
- **Request:** `{ "decision": "approved", "feedback": "Well done." }` or
  `{ "decision": "returned", "feedback": "Add a date filter, please." }` (feedback required when returning).
- **Response `201`:** the review and the task (`completed` when approved, `in_progress` when returned):

```json
{ "review": { "decision": "returned", "feedback": "Add a date filter, please.", "reviewerName": "Rahul Menon",
              "reviewedAt": "2026-12-09T04:42:45+00:00", "attempt": 1 },
  "task": { "id": "T-105", "status": "in_progress", "…": "the whole task" } }
```

- **Errors:** `400 {"decision": ["Choose approved or returned."]}`,
  `400 {"feedback": ["Write feedback for the student: what needs fixing?"]}`,
  `400 {"status": ["This task isn't waiting for review (it is In progress)."]}`,
  `403` "Only the project's mentor can review this task.", `404` if the user can't see the task.

### 8.11 Submission history · `GET /api/tasks/{id}/submissions/`

- **Who:** anyone who can see the task (the mentor, the assigned student, admins).
- **Response `200`:** every submission, oldest first, each with its review or `null`:

```json
[{ "id": 7, "attempt": 1, "studentId": "ananya", "note": "Export works for all classes.", "link": "https://…",
   "submittedAt": "…", "review": { "decision": "returned", "feedback": "Add a date filter, please.",
   "reviewerName": "Rahul Menon", "reviewedAt": "…" } },
 { "id": 8, "attempt": 2, "studentId": "ananya", "note": "Date filter added.", "link": "", "submittedAt": "…",
   "review": { "decision": "approved", "feedback": "Well done.", "reviewerName": "Rahul Menon", "reviewedAt": "…" } }]
```

- **Errors:** `404` if the user can't see the task.

### 8.12 Overview · `GET /api/overview/`

- **Who:** admin only. **Response `200`:** `{ "batch", "dateRange", "reviewDate", "behindThreshold", "projects": [...] }`,
  each project as in 8.5 plus its `mentor` user object.
- **Errors:** `403 {"detail": "Only an admin can see the overview."}`

### 8.13 Member details · `GET /api/members/{username}/`

- **Who:** an admin, or the mentor of the student's team.
- **Response `200`:** `{ "member", "progress", "status", "tasks", "activity" }` for the Member details page.
- **Errors:** `403` "Only the student's mentor or an admin can see this."; `404` if there is no such student.

### 8.14 Try it in Postman

`docs/postman/` has a collection with every call above: logins for each role, the whole happy path (create →
assign → start → submit → return with feedback → resubmit → approve) and the "should fail" cases, each with
automatic checks. Import the collection and the environment, start the backend, and run the collection.

## 9. Questions for the integration team

1. Will the other modules use the same login token, or do they need session login?
2. Is the user list (`/api/users/`) shared with the other group, or do they keep their own users?
3. Should tasks link to anything outside this module (for example, a project from another group's app)?
4. Do we need paging on `GET /api/tasks/` (one project has under 200 tasks today)?
