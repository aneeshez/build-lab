import { useState } from 'react';
import { Ban } from 'lucide-react';
import { Button, Field, Select, StatusChip, TextArea } from '../../../components/ui';
import { FLOW, STATUSES, STATUS_COLOR, flowIndex } from '../../../config/statuses';
import styles from './StatusControl.module.css';

const NOTE_TEXT = {
  return: { label: 'Feedback for the student: what needs fixing?', button: 'Return with feedback' },
  block: { label: 'What is blocking it?', button: 'Mark blocked' },
};

/**
 * Shows where the task is and the status changes this user may make.
 * actions: from config/workflow.js statusActions(task, user)
 * canSetAny: show the "set the status" dropdown (mentors); it lists only the moves in `targets`
 * targets: statuses the user may move the task to (config/workflow.js allowedTargets)
 * onChange(status, note): the note is the feedback (Return) or the reason (Block).
 */
export default function StatusControl({ task, actions, canSetAny = false, targets = [], busy, onChange }) {
  const [noteFor, setNoteFor] = useState(null); // null | 'return' | 'block'
  const [note, setNote] = useState('');
  const step = flowIndex(task.status);

  const ask = (kind) => {
    setNoteFor(kind);
    setNote('');
  };
  const confirmNote = (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    onChange(noteFor === 'return' ? 'in_progress' : 'blocked', note.trim());
    setNoteFor(null);
  };
  const choose = (status) => {
    if (status === task.status) return;
    if (status === 'blocked') ask('block');
    else onChange(status);
  };

  return (
    <div className={styles.control}>
      <div className={styles.current}>
        <StatusChip status={task.status} />
        <span className={styles.steps} aria-label={step >= 0 ? `Step ${step + 1} of ${FLOW.length}` : 'Blocked'}>
          {FLOW.map((s, i) => (
            <i key={s} style={{ background: i <= step ? STATUS_COLOR[task.status] : undefined }} />
          ))}
        </span>
      </div>

      {task.status === 'blocked' && task.blockedReason && (
        <p className={styles.reason}>
          <Ban size={15} strokeWidth={1.8} aria-hidden="true" />
          <span>{task.blockedReason}</span>
        </p>
      )}

      {noteFor ? (
        <form className={styles.note} onSubmit={confirmNote}>
          <Field id="status-note" label={NOTE_TEXT[noteFor].label} required>
            <TextArea id="status-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
          </Field>
          <div className={styles.buttons}>
            <Button type="submit" variant="danger" size="sm" disabled={!note.trim() || busy}>
              {NOTE_TEXT[noteFor].button}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setNoteFor(null)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          {actions.length > 0 && (
            <div className={styles.buttons}>
              {actions.map((a) => (
                <Button
                  key={a.label}
                  variant={a.variant ?? 'light'}
                  size="sm"
                  icon={a.icon}
                  disabled={busy}
                  onClick={() => (a.note ? ask(a.note) : onChange(a.to))}
                >
                  {a.label}
                </Button>
              ))}
            </div>
          )}

          {canSetAny && targets.length > 0 && (
            <Field id="status-select" label="Or set the status">
              <Select
                id="status-select"
                size="md"
                block
                disabled={busy}
                value={task.status}
                onChange={choose}
                options={STATUSES.filter((s) => s.key === task.status || targets.includes(s.key)).map((s) => ({ value: s.key, label: s.label }))}
              />
            </Field>
          )}

          {!actions.length && !(canSetAny && targets.length) && (
            <p className={styles.readOnly}>
              {task.status === 'in_review'
                ? "Submitted. Waiting for the mentor's review."
                : task.status === 'completed'
                  ? 'Approved and completed.'
                  : "Only the assigned student and the mentor can change this task's status."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
