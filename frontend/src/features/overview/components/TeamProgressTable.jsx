import { Button, Panel, ProgressBar } from '../../../components/ui';
import table from '../../../components/ui/Table.module.css';

/** Every team's task numbers in one table. Sent back of `warnAt` or more is shown in rose. */
export default function TeamProgressTable({ projects, onSeeAll, warnAt = 4 }) {
  return (
    <Panel
      title="Team progress"
      action={
        onSeeAll && (
          <Button variant="outline" size="sm" style={{ fontSize: 15 }} onClick={onSeeAll}>
            See all
          </Button>
        )
      }
    >
      <div className={table.scroll}>
        <table className={table.table} style={{ minWidth: 560 }}>
          <thead>
            <tr>
              <th scope="col">Team</th>
              <th scope="col" className={table.num}>Tasks</th>
              <th scope="col" className={table.num}>Completed</th>
              <th scope="col" className={table.num}>Sent back</th>
              <th scope="col" style={{ width: '30%' }}>Progress</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id}>
                <td>
                  <span className={`${table.primary} ${table.nowrap}`}>{p.teamName}</span>
                </td>
                <td className={table.num}>{p.total}</td>
                <td className={table.num}>{p.completed}</td>
                <td className={table.num} style={p.sentBack >= warnAt ? { color: 'var(--danger)' } : undefined}>
                  {p.sentBack}
                </td>
                <td>
                  <span style={{ display: 'grid', gridTemplateColumns: '1fr 44px', alignItems: 'center', gap: 16 }}>
                    <ProgressBar value={p.pct} label={`${p.teamName}: ${p.pct}% completed`} />
                    <span className={table.num}>{p.pct}%</span>
                  </span>
                </td>
              </tr>
            ))}
            {!projects.length && (
              <tr>
                <td colSpan={5} className={table.empty} style={{ textAlign: 'center' }}>
                  No matching teams.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
