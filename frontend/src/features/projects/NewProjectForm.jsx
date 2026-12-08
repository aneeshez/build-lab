import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Field, Select, TextArea, TextInput } from '../../components/ui';
import { createProject } from '../../services/projectService';

// Bar colour on the Overview page (design tokens).
const COLORS = [
  { value: 'var(--accent)', label: 'Pink' },
  { value: 'var(--status-completed)', label: 'Green' },
  { value: 'var(--status-review)', label: 'Violet' },
  { value: 'var(--status-progress)', label: 'Amber' },
  { value: 'var(--status-blocked)', label: 'Rose' },
];
const EMPTY = { name: '', teamName: '', mentorId: '', description: '', color: COLORS[0].value };

/** Admin: create a project (one team). Students are added to it from Users and roles. */
export default function NewProjectForm({ mentors, onCreated, onCancel }) {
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
    if (!values.name.trim()) {
      setErrors({ name: 'Give the project a name.' });
      document.getElementById('project-name')?.focus();
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const project = await createProject({ ...values, mentorId: values.mentorId || null });
      onCreated(project);
    } catch (err) {
      const fields = err.fields ?? {};
      setErrors(fields);
      setMessage(Object.keys(fields).length ? 'Please fix the highlighted fields.' : err.message);
      document.getElementById(`project-${Object.keys(fields)[0] ?? 'name'}`)?.focus();
      setBusy(false);
    }
  };

  const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px 16px' };
  return (
    <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {message && (
        <p role="alert" style={{ color: 'var(--danger)' }}>
          {message}
        </p>
      )}
      <div style={grid}>
        <Field id="project-name" label="Project name" required error={errors.name} hint="e.g. Hostel mess feedback app">
          <TextInput id="project-name" value={values.name} onChange={text('name')} invalid={!!errors.name} autoFocus />
        </Field>
        <Field id="project-teamName" label="Team name" error={errors.teamName} hint="Short name shown in tables. Leave empty to use the project name.">
          <TextInput id="project-teamName" value={values.teamName} onChange={text('teamName')} invalid={!!errors.teamName} />
        </Field>
        <Field id="project-mentorId" label="Mentor" error={errors.mentorId} hint="You can also assign one later.">
          <Select
            id="project-mentorId"
            size="md"
            block
            value={values.mentorId}
            onChange={set('mentorId')}
            options={[{ value: '', label: 'No mentor yet' }, ...mentors.map((m) => ({ value: m.id, label: m.name }))]}
          />
        </Field>
        <Field id="project-color" label="Colour on the Overview" error={errors.color}>
          <Select id="project-color" size="md" block value={values.color} onChange={set('color')} options={COLORS} />
        </Field>
      </div>
      <Field id="project-description" label="Description" hint="Optional. One or two sentences about what the team builds.">
        <TextArea id="project-description" rows={2} value={values.description} onChange={text('description')} />
      </Field>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button type="submit" variant="primary" icon={Plus} disabled={busy}>
          {busy ? 'Creating…' : 'Create project'}
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
