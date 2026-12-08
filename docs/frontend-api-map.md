
# Build Lab Frontend API Map

Team B – Sprint & Task Management – Day 6

## 1. Authentication

| Frontend Action | Method | API |
|---|---|---|
| Login | POST | /api/auth/login/ |
| Logout | POST | /api/auth/logout/ |
| Get current user | GET | /api/me/ |

All authenticated requests must include:

Authorization: Token <token>

## 2. Task Management

| Frontend Screen / Action | Method | API |
|---|---|---|
| Task list | GET | /api/tasks/ |
| Create task | POST | /api/tasks/ |
| Task details | GET | /api/tasks/{id}/ |
| Edit task | PATCH | /api/tasks/{id}/ |
| Delete task | DELETE | /api/tasks/{id}/ |
| Assign task | PATCH | /api/tasks/{id}/ |
| Change task status | PATCH | /api/tasks/{id}/ |

## 3. Filters

Task list supports:

- status
- priority
- assignee
- sprint
- project
- search

Example:

GET /api/tasks/?status=in_progress&priority=high

## 4. Other Module APIs

| Frontend Action | Method | API |
|---|---|---|
| List users | GET | /api/users/ |
| List projects | GET | /api/projects/ |
| Project details | GET | /api/projects/{id}/ |
| List sprints | GET | /api/sprints/ |
| Create sprint | POST | /api/sprints/ |
| Sprint details | GET | /api/sprints/{id}/ |
| Dashboard overview | GET | /api/overview/ |

## 5. Error Handling

| HTTP Status | Frontend Behaviour |
|---|---|
| 400 | Display validation errors |
| 401 | Redirect to login |
| 403 | Display permission error |
| 404 | Display not found message |

## 6. Role-Based UI

### Admin
- View all tasks.
- No task modification controls.

### Mentor
- Create and edit tasks.
- Assign students.
- Review submissions.
- Approve or return tasks.

### Student
- View assigned tasks.
- Start and submit tasks.
- Block and unblock tasks.
- Cannot approve tasks.
