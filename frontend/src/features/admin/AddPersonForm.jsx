import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Button, Field, Select, TextInput } from '../../components/ui';
import { ROLES } from '../../config/permissions';
import { createUser } from '../../services/userService';

const EMPTY = { name: '', username: '', email: '', role: 'student', teamId: '', title: '', password: '' };

/** Admin: add a student, mentor or admin. They log in with the username and password set here. */
export default function AddPersonForm({ projects, onAdded }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const set = (key) => (value) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const text = (key) => (e) => set(key)(e.target.value);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const user = await createUser({ ...values, teamId: values.role === 'student' ? values.teamId || null : null });
      onAdded(user);
      setMessage(`${user.name} can now log in as "${user.id}".`);
      setValues(EMPTY);
      setErrors({});
    } catch (err) {
      setErrors(err.fields ?? {});
      if (!err.fields || !Object.keys(err.fields).length) setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px 16px' };
  return (
    <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={grid}>
        <Field id="person-name" label="Full name" required error={errors.name}>
          <TextInput id="person-name" value={values.name} onChange={text('name')} invalid={!!errors.name} />
        </Field>
        <Field id="person-username" label="Username" required error={errors.username} hint="Used to log in, e.g. ananya">
          <TextInput id="person-username" value={values.username} onChange={text('username')} invalid={!!errors.username} autoComplete="off" />
        </Field>
        <Field id="person-email" label="College email">
          <TextInput id="person-email" type="email" value={values.email} onChange={text('email')} />
        </Field>
        <Field id="person-role" label="Role">
          <Select id="person-role" size="md" block value={values.role} onChange={set('role')} options={Object.entries(ROLES).map(([value, r]) => ({ value, label: r.label }))} />
        </Field>
        {values.role === 'student' && (
          <Field id="person-team" label="Team" error={errors.teamId}>
            <Select
              id="person-team"
              size="md"
              block
              value={values.teamId}
              onChange={set('teamId')}
              options={[{ value: '', label: 'No team yet' }, ...projects.map((p) => ({ value: p.id, label: p.name }))]}
            />
          </Field>
        )}
        <Field id="person-title" label={values.role === 'student' ? 'Area (Frontend, Backend…)' : 'Title'}>
          <TextInput id="person-title" value={values.title} onChange={text('title')} />
        </Field>
        <Field id="person-password" label="First password" required error={errors.password} hint="At least 8 characters. Share it privately.">
          <TextInput id="person-password" type="password" value={values.password} onChange={text('password')} invalid={!!errors.password} autoComplete="new-password" />
        </Field>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <Button type="submit" variant="primary" icon={UserPlus} disabled={busy}>
          {busy ? 'Adding…' : 'Add person'}
        </Button>
        {message && (
          <p role="status" style={{ color: message.includes('can now log in') ? 'var(--success)' : 'var(--danger)' }}>
            {message}
          </p>
        )}
      </div>
    </form>
  );
}
