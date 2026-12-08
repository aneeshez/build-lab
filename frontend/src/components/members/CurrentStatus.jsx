import { Check, Clock, AlertTriangle } from 'lucide-react';
import { Panel, StatTile } from '../ui';
import styles from './CurrentStatus.module.css';

const STATE = {
  on_track: { title: 'On track', icon: Check, tone: styles.success },
  at_risk: { title: 'At risk', icon: Clock, tone: styles.warning },
  behind: { title: 'Behind', icon: AlertTriangle, tone: styles.danger },
};

const times = (n) => `${n} ${n === 1 ? 'time' : 'times'}`;

/** Health callout plus four small numbers about how the member is doing. */
export default function CurrentStatus({ status }) {
  const state = STATE[status.state] ?? STATE.on_track;
  const Icon = state.icon;

  return (
    <Panel title="Current status">
      <div className={`${styles.callout} ${state.tone}`} role="status">
        <span className={styles.iconWrap}>
          <Icon size={20} strokeWidth={2} aria-hidden="true" />
        </span>
        <div>
          <p className={styles.title}>{state.title}</p>
          <p className={styles.message}>{status.message}</p>
        </div>
      </div>

      <div className={styles.grid}>
        <StatTile label="Sent back" value={times(status.sentBack)} />
        <StatTile label="Blocked" value={status.blocked} />
        <StatTile label="Avg. days per task" value={status.avgDaysPerTask} />
        <StatTile label="Late tasks" value={status.lateTasks} />
      </div>
    </Panel>
  );
}
