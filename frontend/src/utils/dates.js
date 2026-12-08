// Date helpers shared by every page. Dates travel as "YYYY-MM-DD" strings (what Django sends).

const pad = (n) => String(n).padStart(2, '0');

export const toISODate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayISO = () => toISODate(new Date());

/** The date `n` days from today, e.g. isoDaysFromToday(1) is tomorrow. */
export const isoDaysFromToday = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toISODate(d);
};

/** Whole days from today to `iso`: 0 = today, 1 = tomorrow, -2 = two days ago. */
export const daysFromToday = (iso) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${iso}T00:00:00`) - today) / 86400000);
};

/** "3 Dec" */
export const formatShortDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** "Today", "Tomorrow" or "3 Dec" */
export const formatDue = (iso) => {
  if (!iso) return '';
  const d = daysFromToday(iso);
  return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : formatShortDate(iso);
};

/** "4 Dec, 10:20" from an ISO date-time ("2026-12-04T10:20:00") */
export const formatDateTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${date}, ${time}`;
};

/**
 * How to show a task's due date: { text, tone } where tone is a Chip tone.
 * Late or due today = 'danger'; completed tasks just show the date.
 */
export const dueInfo = (dueDate, status) => {
  if (!dueDate) return { text: 'No due date', tone: 'neutral' };
  if (status === 'completed') return { text: formatShortDate(dueDate), tone: 'neutral' };
  const d = daysFromToday(dueDate);
  if (d < 0) return { text: `${-d} day${d === -1 ? '' : 's'} late`, tone: 'danger' };
  if (d === 0) return { text: 'Due today', tone: 'danger' };
  if (d === 1) return { text: 'Due tomorrow', tone: 'warning' };
  return { text: formatShortDate(dueDate), tone: 'neutral' };
};
