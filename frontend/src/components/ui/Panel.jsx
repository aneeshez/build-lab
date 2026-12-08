import styles from './Panel.module.css';

/**
 * Dark card that groups content. Optional title and an action on the right.
 * glow: adds the soft plum corner glow (gradient-card-glow).
 */
export default function Panel({ title, action, glow = false, className = '', children, as: Tag = 'section' }) {
  return (
    <Tag className={`${styles.panel} ${glow ? styles.glow : ''} ${className}`}>
      {(title || action) && (
        <header className={styles.header}>
          {title && <h2 className="t-card-title">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </Tag>
  );
}
