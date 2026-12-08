import { useState } from 'react';
import { Button, Panel, ProgressBar } from '../../../components/ui';
import styles from './ProjectProgressPanel.module.css';

const joinNames = (names) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/**
 * One bar per project: how much of its work is completed.
 * The button switches between the share completed (33%) and the count (9/27).
 * A note at the bottom names the projects that are behind.
 */
export default function ProjectProgressPanel({ projects, threshold, weeksToReview }) {
  const [showCount, setShowCount] = useState(false);
  const behind = projects.filter((p) => p.pct < threshold);
  // "Placement portal and lab tracker"
  const behindNames = joinNames(behind.map((p, i) => (i === 0 ? p.teamName : p.teamName.toLowerCase())));

  return (
    <Panel
      title="Project progress"
      action={
        <Button variant="outline" size="sm" style={{ fontSize: 15 }} onClick={() => setShowCount((v) => !v)}>
          {showCount ? 'Count completed' : 'Share completed'}
        </Button>
      }
    >
      <ul className={styles.list}>
        {projects.map((p) => (
          <li key={p.id}>
            <span className={styles.name} title={p.name}>
              {p.name}
            </span>
            <ProgressBar value={p.pct} color={p.color} label={`${p.name}: ${p.pct}% completed`} />
            <span className={styles.value}>{showCount ? `${p.completed}/${p.total}` : `${p.pct}%`}</span>
          </li>
        ))}
        {!projects.length && <li className={styles.empty}>No matching projects.</li>}
      </ul>

      {behind.length > 0 && (
        <p className={styles.note}>
          {behindNames} {behind.length === 1 ? 'is' : 'are'} below {threshold}%
          {weeksToReview > 0 && ` with ${weeksToReview} week${weeksToReview === 1 ? '' : 's'} to the review`}.
        </p>
      )}
    </Panel>
  );
}
