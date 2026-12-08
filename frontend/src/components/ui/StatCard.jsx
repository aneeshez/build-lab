import Chip from './Chip';
import styles from './StatCard.module.css';

const BADGE_TONE = { plum: 'neutral', violet: 'neutral', green: 'success', amber: 'warning', rose: 'danger' };

/**
 * Summary card: icon, badge, label and a big number, on a soft corner glow.
 * tone: 'plum' | 'violet' | 'green' | 'amber' | 'rose' (colours the glow, icon and badge)
 * badgeTone: override the badge colour, e.g. 'danger' for "2 behind"
 */
export default function StatCard({ icon: Icon, tone = 'plum', badge, badgeTone, label, value }) {
  return (
    <article className={`${styles.card} ${styles[tone]}`}>
      <div className={styles.top}>
        <span className={styles.icon} aria-hidden="true">
          {Icon && <Icon size={19} strokeWidth={1.8} />}
        </span>
        {badge && <Chip tone={badgeTone ?? BADGE_TONE[tone]}>{badge}</Chip>}
      </div>
      <p className={styles.label}>{label}</p>
      <p className={styles.value}>{value}</p>
    </article>
  );
}
