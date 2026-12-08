import { daysFromToday, formatShortDate } from '../../utils/dates';

export const SPRINT_STATUS = {
  planned: { label: 'Planned', tone: 'neutral' },
  active: { label: 'Active', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
};

export const sprintDates = (s) => `${formatShortDate(s.startDate)} – ${formatShortDate(s.endDate)}`;

/** "5 days left", "Starts in 3 days", "Ended 2 Dec" */
export function sprintTiming(s) {
  if (s.status === 'completed') return `Ended ${formatShortDate(s.endDate)}`;
  const toStart = daysFromToday(s.startDate);
  if (s.status === 'planned' || toStart > 0) return toStart > 0 ? `Starts in ${toStart} day${toStart === 1 ? '' : 's'}` : 'Ready to start';
  const left = daysFromToday(s.endDate);
  if (left < 0) return `${-left} day${left === -1 ? '' : 's'} over`;
  return left === 0 ? 'Last day' : `${left} day${left === 1 ? '' : 's'} left`;
}

/** Share of the sprint's days that have passed (0-100). */
export function timeUsed(s) {
  const total = daysFromToday(s.endDate) - daysFromToday(s.startDate) + 1;
  const passed = -daysFromToday(s.startDate) + 1;
  return Math.max(0, Math.min(100, Math.round((passed / total) * 100)));
}

/** Active first, then planned (soonest first), then completed (latest first). */
export const sortSprints = (list) => {
  const rank = { active: 0, planned: 1, completed: 2 };
  return [...list].sort(
    (a, b) => rank[a.status] - rank[b.status] || (a.status === 'planned' ? a.startDate.localeCompare(b.startDate) : b.startDate.localeCompare(a.startDate)),
  );
};
