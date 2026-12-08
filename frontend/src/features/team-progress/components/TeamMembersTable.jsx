import { Link } from 'react-router-dom';
import { Avatar, Button, Panel, ProgressBar } from '../../../components/ui';
import table from '../../../components/ui/Table.module.css';

/** Each member's completed and total task counts with a progress bar. */
export default function TeamMembersTable({ members, tasks, query, expanded, onToggle, collapsedCount = 4 }) {
  const q = query.trim().toLowerCase();
  const rows = members
    .map((member) => {
      const own = tasks.filter((t) => t.assigneeId === member.id);
      const completed = own.filter((t) => t.status === 'completed').length;
      return { ...member, total: own.length, completed, progress: own.length ? (completed / own.length) * 100 : 0 };
    })
    .filter((m) => !q || m.name.toLowerCase().includes(q));
  const visible = expanded ? rows : rows.slice(0, collapsedCount);

  return (
    <Panel
      title="Team members"
      action={
        rows.length > collapsedCount && (
          <Button variant="outline" size="sm" onClick={onToggle} style={{ fontSize: 15 }}>
            {expanded ? 'Show less' : 'See all'}
          </Button>
        )
      }
    >
      <div className={table.scroll} style={{ maxHeight: 340 }}>
        <table className={table.table} style={{ minWidth: 420 }}>
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col" className={table.num}>Completed</th>
              <th scope="col" className={table.num}>Total</th>
              <th scope="col" style={{ width: '26%' }}>Progress</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((m) => (
              <tr key={m.id}>
                <td>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <Avatar name={m.name} size={40} color={m.avatarColor} />
                    <Link to={`/members/${m.id}`} className={`${table.primary} ${table.truncate}`} style={{ maxWidth: 170 }}>
                      {m.name}
                    </Link>
                  </span>
                </td>
                <td className={table.num}>{m.completed}</td>
                <td className={table.num}>{m.total}</td>
                <td>
                  <ProgressBar value={m.progress} label={`${m.name}: ${Math.round(m.progress)}% completed`} />
                </td>
              </tr>
            ))}
            {!visible.length && (
              <tr>
                <td colSpan={4} className={table.empty} style={{ textAlign: 'center' }}>
                  No matching team members.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
