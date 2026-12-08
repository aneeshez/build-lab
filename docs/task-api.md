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
| `status` | enum | mentor, assigned student | `todo` · `in_progress` · `in_review` · `completed` · `blocked` |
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
| Mentor | Tasks in projects where they are the mentor | Create, edit, assign, delete; any status change. Returning work (`in_review → in_progress`) needs a `note` |
| Student | Only tasks assigned to them | `status` only: `todo → in_progress`, `in_progress → in_review`, `todo`/`in_progress → blocked` (with a reason), `blocked → in_progress` |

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
{ "note": ["Write feedback for the student: what needs fixing?"] }
```

**Response `403`** (not allowed for this role)

```json
{ "detail": "Students can't move a task from In review to Completed. Your mentor approves work in review." }
```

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

## 8. Other endpoints

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `auth/login/` | anyone | `{ username, password }` → `{ token, user }` |
| POST | `auth/logout/` | logged in | Deletes the token |
| GET | `me/` | logged in | `{ id, name, email, role, title, teamId, avatarColor }` |
| GET | `users/` | logged in | Filters: `role`, `team` |
| POST | `users/` | admin | `{ name, username, email, role, teamId, title, password }` |
| PATCH | `users/{username}/` | admin | `{ role }`, `{ teamId }`, `{ title }`. Not your own role |
| GET | `projects/` | logged in | Only projects the user works in. Filter: `mentor` |
| POST | `projects/` | admin | `{ name, teamName, mentorId, description, color }` → `201` project. `id` is made from the team name (e.g. `"mess-feedback"`). `400` if the name is empty or already used |
| GET, PATCH | `projects/{id}/` | admin / mentor | Admin: `{ mentorId }`. Mentor: `{ description }` |
| GET, POST | `sprints/` | logged in / mentor | Filter `project`. POST `{ projectId, name, goal, startDate, endDate }` |
| GET, PATCH | `sprints/{id}/` | logged in / mentor | `status: "active"` completes the project's other active sprint |
| GET | `overview/` | admin | Batch, dates, every project with counts and mentor |
| GET | `members/{username}/` | admin, or the student's mentor | Member details page |

## 9. Questions for the integration team

1. Will the other modules use the same login token, or do they need session login?
2. Is the user list (`/api/users/`) shared with the other group, or do they keep their own users?
3. Should tasks link to anything outside this module (for example, a project from another group's app)?
4. Do we need paging on `GET /api/tasks/` (one project has under 200 tasks today)?

## 10. Assignment and Review endpoints

### Assign task
POST /api/tasks/{id}/assign/

Request:
{
  "studentId": "ananya",
  "note": "Assigned to Ananya"
}

### Submit task
POST /api/tasks/{id}/submit/

Request:
{
  "note": "Task completed",
  "link": "https://example.com"
}

### Review task
POST /api/tasks/{id}/review/

Request:
{
  "decision": "approved",
  "feedback": "Good work"
}

Decision can be "approved" or "returned".

### List submissions
GET /api/tasks/{id}/submissions/

Returns all submissions for the task.