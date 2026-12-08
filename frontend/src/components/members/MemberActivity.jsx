import { Panel } from '../ui';
import styles from './MemberActivity.module.css';

/** Timeline of what the member did recently (moved tasks, comments, etc.). */
export default function MemberActivity({ items }) {
  return (
    <Panel title="Recent activity">
      {items.length === 0 ? (
        <p className={styles.empty}>No activity yet.</p>
      ) : (
        <ol className={styles.list}>
          {items.map((item) => (
            <li key={item.id}>
              <span className={styles.dot} aria-hidden="true" />
              <div>
                <p>{item.text}</p>
                <p className={styles.time}>{item.when}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
