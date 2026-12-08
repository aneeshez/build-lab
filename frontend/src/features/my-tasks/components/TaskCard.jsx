import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Clock3, MessageSquareWarning } from 'lucide-react';
import { Button, Chip } from '../../../components/ui';
import { FLOW, STATUS_COLOR, STATUS_TINT, flowIndex } from '../../../config/statuses';
import { openFeedback, statusActions } from '../../../config/workflow';
import { dueInfo } from '../../../utils/dates';
import styles from './TaskCard.module.css';

// Where a blocked task was before it was blocked (for the step bars).
const blockedFrom = (task) => [...task.history].reverse().find((e) => e.type === 'status' && e.to === 'blocked')?.from ?? 'todo';

/**
 * Task card from the design spec: radius 16, padding 14, status-tint gradient,
 * ID pill outlined in the status colour, step bars up to the current step.
 * Buttons come from the workflow rules for the signed-in student.
 */
export default function TaskCard({ task, user, busy, onMove }) {
  const [blocking, setBlocking] = useState(false);
  const [note, setNote] = useState('');

  const actions = statusActions(task, user);
  const forward = actions.filter((a) => !a.note);
  const canBlock = actions.some((a) => a.to === 'blocked');
  const feedback = openFeedback(task);
  const step = flowIndex(task.status === 'blocked' ? blockedFrom(task) : task.status);
  const due = task.status === 'completed' ? { text: 'Completed', tone: 'success' } : dueInfo(task.dueDate, task.status);
  const late = due.tone === 'danger' || task.status === 'blocked';

  return (
    <article
      className={`${styles.card} ${late ? styles.late : ''}`}
      style={{ '--c': STATUS_COLOR[task.status], '--tint': STATUS_TINT[task.status] }}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', task.id)}
    >
      <header className={styles.head}>
        <span className={styles.id}>{task.id}</span>
        <span className={styles.steps} aria-label={`Step ${step + 1} of ${FLOW.length}`}>
          {FLOW.map((s, i) => (
            <i key={s} className={i <= step ? styles.filled : undefined} />
          ))}
        </span>
      </header>

      <h3 className={styles.title}>
        <Link to={`/tasks/${task.id}`} className={styles.titleLink}>
          {task.title}
        </Link>
      </h3>

      <footer className={styles.meta}>
        <Chip>{task.tag}</Chip>
        {task.dueDate && (
          <Chip tone={due.tone}>
            <Clock3 size={13} strokeWidth={1.8} aria-hidden="true" />
            {due.text}
          </Chip>
        )}
      </footer>

      {task.status === 'blocked' && task.blockedReason && (
        <p className={styles.returned}>
          <Ban size={14} strokeWidth={1.8} aria-hidden="true" />
          <span>Blocked: {task.blockedReason}</span>
        </p>
      )}
      {feedback && (
        <p className={styles.returned}>
          <MessageSquareWarning size={14} strokeWidth={1.8} aria-hidden="true" />
          <span>Mentor feedback: {feedback.note}</span>
        </p>
      )}
      {task.status === 'in_review' && <p className={styles.waiting}>Waiting for your mentor's review</p>}

      {blocking ? (
        <form
          className={styles.returnForm}
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            onMove(task, 'blocked', note.trim());
            setBlocking(false);
            setNote('');
          }}
        >
          <textarea autoFocus rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is blocking it?" aria-label="Reason it is blocked" />
          <div className={styles.row}>
            <Button type="submit" variant="danger" size="sm" block disabled={!note.trim() || busy}>
              Block
            </Button>
            <Button variant="outline" size="sm" block onClick={() => setBlocking(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          {forward.map((a) => (
            <Button key={a.label} variant="light" size="sm" block disabled={busy} onClick={() => onMove(task, a.to)}>
              {a.label}
            </Button>
          ))}
          <div className={styles.links}>
            {canBlock && (
              <button type="button" className={styles.danger} onClick={() => setBlocking(true)}>
                Block
              </button>
            )}
            <Link to={`/tasks/${task.id}`}>Details</Link>
          </div>
        </>
      )}
    </article>
  );
}
