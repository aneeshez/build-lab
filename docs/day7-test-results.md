# Day 7 Backend Validation Results

Date: 10 December 2026

## Results

- Model and migration check: `python manage.py makemigrations --check --dry-run` reported **No changes detected**.
- Workflow check: backend transition rules match `frontend/src/config/workflow.js`; backend tests cover allowed moves and permission failures.
- Backend suite: `python manage.py test core` passed **49 tests** after the blocked-history fix.
- Postman: **39 requests, 65 assertions, 0 failures** against a fresh temporary SQLite database on port 8001.
- Frontend production build: `npm run build` succeeded after the blocked-history fix.

## Lifecycle demonstration

The collection completed the flow with a mentor creating and assigning the task, the assigned student starting and submitting it, the mentor returning it with feedback, the student resubmitting, and the mentor approving it. The task ended as `completed`, and submission history showed two attempts with the return and approval decisions.

The collection also checked list, task detail, update, reassignment, and submission history. Authentication and permission checks passed: unauthenticated task listing returned `401`; a student editing a task, a student approving their task, and an admin changing a task returned `403`; another student opening the task returned `404`; invalid transitions and missing feedback or block reasons returned `400`.

## Issue fixed

When a task was blocked with `blockedReason` but without a separate `note`, the task stored the reason but its status history entry had an empty note. The API now copies the blocked reason into the status history note so the reason remains visible in task history after unblocking. A regression assertion was added.

## Authentication and integration notes

- Login is `POST /api/auth/login/`; subsequent API requests require `Authorization: Token <token>`.
- The task sheet says an admin creates and assigns the task, but the established API and workflow rules make admins read-only on tasks. The backend correctly rejects admin task changes. The end-to-end demo therefore used the mentor for task creation and assignment; confirm this actor mismatch with the team lead before changing the permission rule.
- The other modules' shared-login/token arrangement remains an open integration question in `docs/task-api.md` section 9.
