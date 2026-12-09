import { useEffect, useState } from 'react';
import { Button, Field, Select, TextArea, TextInput } from '../../../components/ui';
import { PRIORITIES, STATUSES, TAGS } from '../../../config/statuses';
import { START_STATUSES, allowedTargets } from '../../../config/workflow';
import { useAuth } from '../../../auth/AuthContext';
import { daysFromToday } from '../../../utils/dates';
import styles from './TaskEditor.module.css';

export const EMPTY_TASK = {
  sprintId: '',
  title: '',
  description: '',
  assigneeId: '',
  status: 'todo',
  priority: 'medium',
  dueDate: '',
  tag: TAGS[0],
  blockedReason: '',
};

const TITLE_MAX = 120;

/** Returns { field: message } for anything that needs fixing. */
export function validateTask(values, { isNew }) {
  const errors = {};
  if (!values.title.trim()) errors.title = 'Give the task a title.';
  else if (values.title.trim().length > TITLE_MAX) errors.title = `Keep the title under ${TITLE_MAX} characters.`;
  if (values.status === 'blocked' && !values.blockedReason.trim()) errors.blockedReason = 'Say what is blocking the task.';
  if (isNew && values.dueDate && daysFromToday(values.dueDate) < 0) errors.dueDate = "The due date can't be in the past.";
  return errors;
}

/**
 * Task form used to create a task and to edit one.
 * onSubmit receives cleaned values; `busy` disables the buttons while saving.
 * serverErrors: { field: message } from the API (err.fields), shown next to the matching field.
 */
export default function TaskEditor({
  initial = EMPTY_TASK,
  members,
  sprints = [],
  isNew = false,
  submitLabel,
  busy = false,
  serverErrors,
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState({
    ...EMPTY_TASK,
    ...initial,
    assigneeId: initial.assigneeId ?? '',
    dueDate: initial.dueDate ?? '',
    sprintId: initial.sprintId ?? '',
  });
  const [errors, setErrors] = useState({});
  const { user } = useAuth();
  // New tasks start as To do, In progress or Blocked; an existing task can only move where the workflow allows.
  // Returning work (In review -> In progress) needs feedback, so it is done with the Return button, not here.
  const statusChoices = isNew
    ? START_STATUSES
    : [initial.status, ...allowedTargets(initial, user).filter((s) => !(initial.status === 'in_review' && s === 'in_progress'))];

  // Errors the server found (e.g. an assignee from another team) go next to their fields.
  useEffect(() => {
    if (serverErrors && Object.keys(serverErrors).length) {
      setErrors((e) => ({ ...e, ...serverErrors }));
      document.getElementById(`task-${Object.keys(serverErrors)[0]}`)?.focus();
    }
  }, [serverErrors]);
  const set = (key) => (value) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const fromEvent = (key) => (e) => set(key)(e.target.value);

  const submit = (e) => {
    e.preventDefault();
    const found = validateTask(values, { isNew });
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`task-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    onSubmit({
      ...values,
      title: values.title.trim(),
      description: values.description.trim(),
      blockedReason: values.status === 'blocked' ? values.blockedReason.trim() : '',
    });
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Field id="task-title" label="Title" required error={errors.title} className={styles.full}>
        <TextInput
          id="task-title"
          value={values.title}
          onChange={fromEvent('title')}
          placeholder="What needs to be done?"
          maxLength={TITLE_MAX + 20}
          invalid={!!errors.title}
          autoFocus={isNew}
        />
      </Field>

      <Field id="task-description" label="Description" hint="Optional. What done looks like, links, notes." className={styles.full}>
        <TextArea id="task-description" value={values.description} onChange={fromEvent('description')} rows={4} />
      </Field>

      <Field id="task-assigneeId" label="Assignee" error={errors.assigneeId}>
        <Select
          id="task-assigneeId"
          size="md"
          block
          value={values.assigneeId}
          onChange={set('assigneeId')}
          options={[{ value: '', label: 'Unassigned' }, ...members.map((m) => ({ value: m.id, label: m.name }))]}
        />
      </Field>

      <Field id="task-status" label="Status" error={errors.status}>
        <Select
          id="task-status"
          size="md"
          block
          value={values.status}
          onChange={set('status')}
          options={STATUSES.filter((s) => statusChoices.includes(s.key)).map((s) => ({ value: s.key, label: s.label }))}
        />
      </Field>

      <Field id="task-priority" label="Priority" error={errors.priority}>
        <Select
          id="task-priority"
          size="md"
          block
          value={values.priority}
          onChange={set('priority')}
          options={Object.entries(PRIORITIES).map(([value, label]) => ({ value, label }))}
        />
      </Field>

      <Field id="task-dueDate" label="Due date" error={errors.dueDate}>
        <TextInput id="task-dueDate" type="date" value={values.dueDate} onChange={fromEvent('dueDate')} invalid={!!errors.dueDate} />
      </Field>

      <Field id="task-sprintId" label="Sprint" error={errors.sprintId}>
        <Select
          id="task-sprintId"
          size="md"
          block
          value={values.sprintId}
          onChange={set('sprintId')}
          options={[
            { value: '', label: 'Backlog (no sprint)' },
            ...sprints.filter((s) => s.status !== 'completed' || s.id === values.sprintId).map((s) => ({ value: s.id, label: `${s.name}${s.status === 'active' ? ' (active)' : ''}` })),
          ]}
        />
      </Field>

      <Field id="task-tag" label="Category">
        <Select id="task-tag" size="md" block value={values.tag} onChange={set('tag')} options={TAGS.map((t) => ({ value: t, label: t }))} />
      </Field>

      {values.status === 'blocked' && (
        <Field id="task-blockedReason" label="What is blocking it?" required error={errors.blockedReason} className={styles.full}>
          <TextArea
            id="task-blockedReason"
            value={values.blockedReason}
            onChange={fromEvent('blockedReason')}
            rows={2}
            invalid={!!errors.blockedReason}
          />
        </Field>
      )}

      <div className={`${styles.full} ${styles.actions}`}>
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
