
# Build Lab Task Workflow Rules

Team B – Sprint & Task Management – Day 6

## 1. Task Statuses

- todo
- in_progress
- in_review
- completed
- blocked

## 2. Allowed Status Transitions

| From | To | Who can perform |
|---|---|---|
| todo | in_progress | Assigned student or mentor |
| in_progress | in_review | Assigned student only |
| in_review | completed | Mentor only |
| in_review | in_progress | Mentor only |
| todo | blocked | Assigned student or mentor |
| in_progress | blocked | Assigned student or mentor |
| in_review | blocked | Assigned student or mentor |
| blocked | in_progress | Assigned student or mentor |
| completed | in_progress | Mentor only |

All other transitions are invalid.

## 3. Workflow Rules

1. Only assigned students can submit tasks for review.
2. A task must have an assignee before submission.
3. Mentors can approve or return submitted tasks.
4. Returning a task requires feedback.
5. Blocking a task requires a reason.
6. Block reason is cleared when the task leaves blocked status.
7. Admin users have read-only access to tasks.
8. Completed tasks can only be reopened by mentors.
9. A new task starts as To do, In progress or Blocked. It can't be created straight into In review or Completed.

## 4. Permissions

### Admin
- Can view all tasks.
- Cannot create, edit, assign, delete or change task status.

### Mentor
- Can create, edit, assign and delete tasks in their projects.
- Can change task status.
- Can approve or return submitted tasks.
- Must provide feedback when returning a task.

### Student
- Can view only tasks assigned to them.
- Can start assigned tasks.
- Can submit tasks for review.
- Can block and unblock assigned tasks.
- Cannot approve or complete tasks directly.

## 5. Error Responses

| Status | Meaning |
|---|---|
| 400 | Invalid status transition or missing required field |
| 403 | User does not have permission |
| 404 | Task not found or not accessible |

### Validation examples (400)

These are the exact responses from the backend.

Missing feedback when returning work:
`{"feedback": ["Write feedback for the student: what needs fixing?"]}`

Missing blocked reason:
`{"blockedReason": ["Say what is blocking the task."]}`

A move that isn't in the table (for anyone):
`{"status": ["Can't move a task from To do to Completed."]}`

A status that doesn't exist:
`{"status": ["\"done\" is not a task status."]}`

Creating a task in a later status:
`{"status": ["A new task starts as To do, In progress or Blocked."]}`

### Permission examples (403)

The move exists, but this user may not make it:

| Who tried | Message |
|---|---|
| A student approves work in review | `{"detail": "Only the mentor can approve work in review."}` |
| A student returns work | `{"detail": "Only the mentor can return work with feedback."}` |
| A student reopens a completed task | `{"detail": "Only the mentor can reopen a completed task."}` |
| A mentor submits for review | `{"detail": "Only the student this task is assigned to can submit it for review."}` |
| An admin changes a task | `{"detail": "Admins can view tasks but not change them."}` |

A student who isn't assigned to the task, or a mentor of another team, can't see it at all: `404`.
