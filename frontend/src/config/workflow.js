import { Ban, Check, Play, RotateCcw, Send, Undo2 } from 'lucide-react';

/*
 * Status changes each role may make.
 * - Student (only on tasks assigned to them): Start, Submit for review, Resubmit after feedback, Block, Unblock.
 * - Mentor: Approve or Return (with feedback) work in review, Reopen, Block, Unblock, or set any status.
 * - Admin: monitors only.
 * Actions with `note` ask for text first: feedback when returning, the reason when blocking.
 */

const BLOCK = { to: 'blocked', label: 'Block', icon: Ban, note: 'block', variant: 'danger' };

/** The last feedback a mentor left when returning the task, or null. */
export function latestFeedback(task) {
  return [...(task?.history ?? [])].reverse().find((e) => e.type === 'status' && e.from === 'in_review' && e.to === 'in_progress' && e.note) ?? null;
}

/** Feedback the student still has to act on (task was returned and not yet resubmitted). */
export function openFeedback(task) {
  const fb = latestFeedback(task);
  if (!fb || !['in_progress', 'blocked', 'todo'].includes(task.status)) return null;
  const resubmitted = task.history.some((e) => e.at > fb.at && e.type === 'status' && e.to === 'in_review');
  return resubmitted ? null : fb;
}

export function statusActions(task, user) {
  if (!task || !user) return [];

  if (user.role === 'mentor') {
    switch (task.status) {
      case 'in_review':
        return [
          { to: 'completed', label: 'Approve', icon: Check },
          { to: 'in_progress', label: 'Return', icon: Undo2, note: 'return', variant: 'danger' },
        ];
      case 'completed':
        return [{ to: 'in_progress', label: 'Reopen', icon: RotateCcw, variant: 'outline' }];
      case 'blocked':
        return [{ to: 'in_progress', label: 'Unblock', icon: Play }];
      default:
        return [BLOCK];
    }
  }

  if (user.role === 'student' && task.assigneeId === user.id) {
    switch (task.status) {
      case 'todo':
        return [{ to: 'in_progress', label: 'Start', icon: Play }, BLOCK];
      case 'in_progress':
        return [{ to: 'in_review', label: latestFeedback(task) ? 'Resubmit for review' : 'Submit for review', icon: Send }, BLOCK];
      case 'blocked':
        return [{ to: 'in_progress', label: 'Unblock', icon: Play }];
      default:
        return [];
    }
  }

  return [];
}

/** Mentors may also jump a task to any status from a dropdown. */
export const canSetAnyStatus = (user) => user?.role === 'mentor';

/*
 * The same transition table as backend/core/workflow.py, so the app only offers moves the server accepts.
 * Keep the two in step. Key "from>to", value = who may make the move.
 */
const TRANSITIONS = {
  'todo>in_progress': ['student', 'mentor'],
  'in_progress>in_review': ['student'],
  'in_review>completed': ['mentor'],
  'in_review>in_progress': ['mentor'],
  'todo>blocked': ['student', 'mentor'],
  'in_progress>blocked': ['student', 'mentor'],
  'in_review>blocked': ['student', 'mentor'],
  'blocked>in_progress': ['student', 'mentor'],
  'completed>in_progress': ['mentor'],
};

/** Statuses a new task may start in. */
export const START_STATUSES = ['todo', 'in_progress', 'blocked'];

/** "mentor", "student" (the assigned student), "admin" or null. Mentors only ever see their own teams' tasks. */
const roleOn = (task, user) =>
  user?.role === 'admin' ? 'admin' : user?.role === 'mentor' ? 'mentor' : user?.role === 'student' && task.assigneeId === user.id ? 'student' : null;

/** The statuses this user may move the task to from its current status. */
export function allowedTargets(task, user) {
  const role = roleOn(task, user);
  return Object.entries(TRANSITIONS)
    .filter(([key, roles]) => key.startsWith(`${task.status}>`) && roles.includes(role))
    .map(([key]) => key.split('>')[1]);
}
