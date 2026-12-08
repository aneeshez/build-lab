import styles from './StatTile.module.css';

/** Small labelled number, used inside panels. */
export default function StatTile({ label, value }) {
  return (
    <div className={styles.tile}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{value}</span>
    </div>
  );
}
