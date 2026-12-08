import styles from './IconButton.module.css';

/** Round 48px icon button. `dot` shows the accent notification dot. */
export default function IconButton({ icon: Icon, label, dot = false, className = '', ...rest }) {
  return (
    <button type="button" className={`${styles.iconButton} ${className}`} aria-label={label} {...rest}>
      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
      {dot && <span className={styles.dot} aria-hidden="true" />}
    </button>
  );
}
