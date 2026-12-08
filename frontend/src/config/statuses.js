// Task statuses agreed with the team and the backend. Keys match the `status` values Django stores.
// Labels are sentence case, as the typography spec asks.
export const STATUSES = [
  { key: 'todo', label: 'To do' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'in_review', label: 'In review' },
  { key: 'completed', label: 'Completed' },
  { key: 'blocked', label: 'Blocked' },
];

// The normal path a task moves along. Blocked sits outside it (a task can be blocked at any step).
export const FLOW = ['todo', 'in_progress', 'in_review', 'completed'];

// CSS variable used for each status's dot, chart segment and text.
export const STATUS_COLOR = {
  todo: 'var(--status-todo)',
  in_progress: 'var(--status-progress)',
  in_review: 'var(--status-review)',
  completed: 'var(--status-completed)',
  blocked: 'var(--status-blocked)',
};

// Dark tint of each status: chip backgrounds and the top of task cards.
export const STATUS_TINT = {
  todo: 'var(--status-todo-bg)',
  in_progress: 'var(--status-progress-bg)',
  in_review: 'var(--status-review-bg)',
  completed: 'var(--status-completed-bg)',
  blocked: 'var(--status-blocked-bg)',
};

// Task categories (the tag chip on a task).
export const TAGS = ['Frontend', 'Backend', 'Database', 'Docs', 'DevOps', 'Testing'];

export const PRIORITIES = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const statusLabel = (key) => STATUSES.find((s) => s.key === key)?.label ?? key;
export const flowIndex = (key) => FLOW.indexOf(key);

/** { todo: 3, in_progress: 2, ... } for a list of tasks */
export const countByStatus = (tasks) =>
  Object.fromEntries(STATUSES.map((s) => [s.key, tasks.filter((t) => t.status === s.key).length]));
