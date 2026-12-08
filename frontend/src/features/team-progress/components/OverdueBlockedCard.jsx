import { Link } from 'react-router-dom';
import { Ban, Clock3 } from 'lucide-react';
import { Avatar, Chip, Panel } from '../../../components/ui';
import { daysFromToday } from '../../../utils/dates';
import styles from './PendingReviewsCard.module.css';

/** Tasks that need the mentor's attention: blocked, or past their due date. */
export default function OverdueBlockedCard({ tasks, memberById }) {
  const rows = tasks
    .filter((t) => t.status !== 'completed' && (t.status === 'blocked' || (t.dueDate && daysFromToday(t.dueDate) < 0)))
    .sort((a, b) => (a.status === 'blocked' ? -1 : 0) - (b.status === 'blocked' ? -1 : 0) || (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));

  return (
    <Panel title="Overdue and blocked" action={<Chip tone={rows.length ? 'danger' : 'success'}>{rows.length ? `${rows.length} need help` : 'All clear'}</Chip>}>
      <div className={styles.list}>
        {rows.map((t) => {
          const member = memberById[t.assigneeId];
          const lateBy = t.dueDate ? -daysFromToday(t.dueDate) : 0;
          return (
            <Link key={t.id} to={`/tasks/${t.id}`} className={styles.row} style={{ color: 'inherit' }}>
              <div className={styles.main}>
                <Avatar name={member?.name ?? '?'} size={44} color={member?.avatarColor ?? 1} />
                <div className={styles.text}>
                  <h3 className={styles.title}>{t.title}</h3>
                  <p className={styles.meta}>
                    {t.id}, {member?.name.split(' ')[0] ?? 'Unassigned'}
                    {t.status === 'blocked' && t.blockedReason ? `: ${t.blockedReason}` : ''}
                  </p>
                </div>
                {t.status === 'blocked' ? (
                  <Chip tone="danger">
                    <Ban size={13} strokeWidth={1.8} aria-hidden="true" />
                    Blocked
                  </Chip>
                ) : (
                  <Chip tone="danger">
                    <Clock3 size={13} strokeWidth={1.8} aria-hidden="true" />
                    {lateBy} day{lateBy === 1 ? '' : 's'} late
                  </Chip>
                )}
              </div>
            </Link>
          );
        })}
        {!rows.length && <p className={styles.empty}>Nothing is overdue or blocked.</p>}
      </div>
    </Panel>
  );
}
