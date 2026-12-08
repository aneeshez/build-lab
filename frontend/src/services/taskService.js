import { api, query } from './api';
import { listUsers } from './userService';

/*
 * Tasks. Django decides what each user may see and change (backend/core/workflow.py):
 * students get their own tasks, mentors their projects' tasks, admins everything.
 *
 * Task: { id, projectId, sprintId, title, description, status, priority, assigneeId, dueDate, tag,
 *         blockedReason, submittedAt, createdBy, createdAt, updatedAt, history: [{ at, by, type, from, to, note }] }
 */

const FIELDS = ['projectId', 'sprintId', 'title', 'description', 'status', 'priority', 'assigneeId', 'dueDate', 'tag', 'blockedReason'];
const NULL_WHEN_EMPTY = ['sprintId', 'assigneeId', 'dueDate'];

/** Only send the fields the API accepts; empty ids and dates become null. */
const pick = (values) =>
  Object.fromEntries(
    FIELDS.filter((k) => k in values).map((k) => [k, NULL_WHEN_EMPTY.includes(k) && !values[k] ? null : values[k]]),
  );

/** filters: { status, assigneeId ('unassigned' for none), priority, search, sprintId, projectId } */
export const listTasks = (filters = {}) =>
  api(
    `/tasks/${query({
      status: filters.status,
      assignee: filters.assigneeId,
      priority: filters.priority,
      search: filters.search,
      sprint: filters.sprintId,
      project: filters.projectId,
    })}`,
  );

export const getTask = (id) => api(`/tasks/${id}/`);

export const createTask = (values) => api('/tasks/', { method: 'POST', body: pick(values) });

/** `note` = the mentor's feedback when returning work, or the reason when blocking. */
export const updateTask = (id, patch, note) => api(`/tasks/${id}/`, { method: 'PATCH', body: { ...pick(patch), ...(note ? { note } : {}) } });

export const deleteTask = (id) => api(`/tasks/${id}/`, { method: 'DELETE' });

/** Students a task in this project can be assigned to. */
export const listMembers = (projectId) => listUsers({ role: 'student', teamId: projectId });
