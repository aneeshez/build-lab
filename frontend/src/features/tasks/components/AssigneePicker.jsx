import { Avatar, Field, Select } from '../../../components/ui';

/** Shows who owns the task and reassigns it. */
export default function AssigneePicker({ assigneeId, members, busy, onAssign }) {
  const member = members.find((m) => m.id === assigneeId);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {member ? (
          <>
            <Avatar name={member.name} size={44} color={member.avatarColor} />
            <div>
              <p style={{ fontSize: 17, lineHeight: '22px' }}>{member.name}</p>
              <p style={{ fontSize: 13, lineHeight: '18px', color: 'var(--ink-secondary)' }}>{member.title}</p>
            </div>
          </>
        ) : (
          <p style={{ color: 'var(--ink-muted)' }}>Nobody is assigned yet.</p>
        )}
      </div>
      <Field id="assignee-select" label={member ? 'Reassign to' : 'Assign to'}>
        <Select
          id="assignee-select"
          size="md"
          block
          disabled={busy}
          value={assigneeId ?? ''}
          onChange={(value) => onAssign(value || null)}
          options={[{ value: '', label: 'Unassigned' }, ...members.map((m) => ({ value: m.id, label: m.name }))]}
        />
      </Field>
    </div>
  );
}
