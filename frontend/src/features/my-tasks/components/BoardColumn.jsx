import { STATUS_COLOR } from '../../../config/statuses';
import styles from './BoardColumn.module.css';

/** One status column on the board: pill header with the count, then the cards. Accepts dropped cards. */
export default function BoardColumn({ status, count, highlighted, isOver, onDragOver, onDragLeave, onDrop, children }) {
  return (
    <div
      className={`${styles.column} ${isOver ? styles.over : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver();
      }}
      onDragLeave={onDragLeave}
      onDrop={(e) => {
        e.preventDefault();
        onDrop(e.dataTransfer.getData('text/plain'));
      }}
    >
      <div className={`${styles.head} ${highlighted ? styles.highlighted : ''}`}>
        <span className={styles.label}>
          <span className={styles.dot} style={{ background: STATUS_COLOR[status.key] }} aria-hidden="true" />
          {status.label}
        </span>
        <span className={styles.count}>{count}</span>
      </div>
      {children}
    </div>
  );
}
