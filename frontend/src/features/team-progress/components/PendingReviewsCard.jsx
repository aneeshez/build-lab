import { useState } from 'react';
import { Check, Undo2 } from 'lucide-react';
import { Avatar, Button, Panel } from '../../../components/ui';
import { daysFromToday } from '../../../utils/dates';
import styles from './PendingReviewsCard.module.css';

const sentWhen = (iso) => {
  if (!iso) return 'Recently';
  const d = -daysFromToday(iso.slice(0, 10));
  return d <= 0 ? 'Sent today' : d === 1 ? 'Sent yesterday' : `Sent ${d} days ago`;
};

/**
 * Tasks In review. Approve marks them Completed; Return sends them back to In progress
 * and needs a note saying what to fix (backward actions always carry a note).
 */
export default function PendingReviewsCard({ tasks, memberById, onReview, canReview = true }) {
  const pending = tasks.filter((t) => t.status === 'in_review');
  const [returning, setReturning] = useState(null); // task id
  const [note, setNote] = useState('');

  const closeReturn = () => {
    setReturning(null);
    setNote('');
  };

  return (
    <Panel
      title={canReview ? 'Waiting for your review' : 'Waiting for review'}
      action={<span className={styles.count} aria-label={`${pending.length} waiting`}>{pending.length}</span>}
    >
      <div className={styles.list}>
        {pending.map((task) => {
          const member = memberById[task.assigneeId];
          const firstName = member?.name.split(' ')[0] ?? 'Unassigned';
          return (
            <article key={task.id} className={styles.row}>
              <div className={styles.main}>
                <Avatar name={member?.name ?? '?'} size={44} color={member?.avatarColor ?? 1} />
                <div className={styles.text}>
                  <h3 className={styles.title}>{task.title}</h3>
                  <p className={styles.meta}>
                    {task.id}, {firstName}, {sentWhen(task.submittedAt)}
                  </p>
                </div>
                {canReview && returning !== task.id && (
                  <div className={styles.actions}>
                    <Button variant="light" size="sm" icon={Check} onClick={() => onReview(task.id, 'approve')}>
                      Approve
                    </Button>
                    <Button variant="danger" size="sm" icon={Undo2} onClick={() => setReturning(task.id)}>
                      Return
                    </Button>
                  </div>
                )}
              </div>

              {returning === task.id && (
                <form
                  className={styles.returnForm}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!note.trim()) return;
                    onReview(task.id, 'return', note.trim());
                    closeReturn();
                  }}
                >
                  <label htmlFor={`note-${task.id}`} className="sr-only">
                    Feedback for the student: what needs fixing?
                  </label>
                  <textarea
                    id={`note-${task.id}`}
                    autoFocus
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="What needs fixing?"
                  />
                  <div className={styles.actions}>
                    <Button type="submit" variant="danger" size="sm" disabled={!note.trim()}>
                      Return with feedback
                    </Button>
                    <Button variant="outline" size="sm" onClick={closeReturn}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </article>
          );
        })}
        {!pending.length && <p className={styles.empty}>All caught up. Nothing is waiting for review.</p>}
      </div>
    </Panel>
  );
}
