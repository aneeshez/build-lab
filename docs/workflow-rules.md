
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

### Validation examples

Missing feedback:
`{"feedback": ["Feedback is required."]}`

Missing blocked reason:
`{"blockedReason": ["A reason is required."]}`

Invalid transition:
`{"status": ["Invalid status transition."]}`
