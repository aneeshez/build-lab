import { MessageSquareWarning } from 'lucide-react';
import { formatDateTime } from '../../../utils/dates';

/** The mentor's feedback on a returned task, shown until the student resubmits. */
export default function FeedbackNote({ feedback, forStudent = false }) {
  if (!feedback) return null;
  return (
    <div
      role="note"
      style={{
        display: 'flex',
        gap: 12,
        padding: '14px 16px',
        borderRadius: 'var(--radius-tile)',
        border: '1px solid var(--danger-border)',
        background: 'var(--danger-bg)',
      }}
    >
      <MessageSquareWarning size={19} strokeWidth={1.8} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--danger-action)', marginTop: 2 }} />
      <div>
        <p style={{ color: 'var(--danger-action)', fontWeight: 500 }}>Mentor feedback</p>
        <p style={{ marginTop: 4 }}>{feedback.note}</p>
        <p style={{ marginTop: 6, fontSize: 13, color: 'var(--ink-secondary)' }}>
          {feedback.by}, {formatDateTime(feedback.at)}
          {forStudent && '. Fix it, then resubmit for review.'}
        </p>
      </div>
    </div>
  );
}
