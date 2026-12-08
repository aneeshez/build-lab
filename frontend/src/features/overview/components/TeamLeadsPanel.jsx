import { Avatar, Button, Panel } from '../../../components/ui';
import styles from './TeamLeadsPanel.module.css';

/** Each team's mentor (assigned by the admin), and how big the team is. */
export default function TeamLeadsPanel({ projects, onManage }) {
  return (
    <Panel
      title="Mentors"
      action={
        onManage && (
          <Button variant="outline" size="sm" style={{ fontSize: 15 }} onClick={onManage}>
            Manage
          </Button>
        )
      }
    >
      <ul className={styles.list}>
        {projects.map((p) => (
          <li key={p.id}>
            <Avatar name={p.lead.name} size={44} color={p.lead.avatarColor} />
            <div className={styles.text}>
              <p className={styles.name}>{p.lead.name}</p>
              <p className={styles.team}>{p.teamName}</p>
            </div>
            <span className={styles.members}>{p.members} members</span>
          </li>
        ))}
        {!projects.length && <li className={styles.empty}>No matching teams.</li>}
      </ul>
    </Panel>
  );
}
