import styles from './PageHeader.module.css';

/** Page title + light subtitle, with an optional action (link/button) on the right. */
export default function PageHeader({ title, subtitle, action }) {
  return (
    <div className={styles.header}>
      <div>
        <h1 className="t-page-title">{title}</h1>
        {subtitle && <p className={`t-subtitle ${styles.subtitle}`}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
