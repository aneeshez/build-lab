import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Undo2 } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import { Button, Field, Panel, Select, TextArea, TextInput, useToast } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { listProjects } from '../../services/projectService';
import { createSprint, getSprint, updateSprint } from '../../services/sprintService';
import { SPRINT_STATUS } from './sprintUtils';
import styles from './Sprints.module.css';

function validate(v) {
  const e = {};
  if (!v.name.trim()) e.name = 'Give the sprint a name.';
  if (!v.startDate) e.startDate = 'Pick a start date.';
  if (!v.endDate) e.endDate = 'Pick an end date.';
  else if (v.startDate && v.endDate < v.startDate) e.endDate = 'The end date must be after the start date.';
  return e;
}

/** Create a sprint (/sprints/new) or edit one (/sprints/:id/edit). Mentors only. */
export default function SprintFormPage() {
  const { sprintId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [projects, setProjects] = useState(null);
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mine = await listProjects();
      const start = sprintId ? await getSprint(sprintId) : { projectId: mine[0]?.id ?? '', name: '', goal: '', startDate: '', endDate: '', status: 'planned' };
      if (!cancelled) {
        setProjects(mine);
        setValues(start);
      }
    })().catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [sprintId, user]);

  const set = (key) => (value) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`sprint-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const clean = { ...values, name: values.name.trim(), goal: values.goal.trim() };
      const saved = sprintId ? await updateSprint(sprintId, clean) : await createSprint(clean);
      toast.success(sprintId ? 'Sprint saved.' : `${saved.name} created. Add tasks to it next.`);
      navigate(`/sprints/${saved.id}`, { replace: true });
    } catch (err) {
      setErrors(err.fields ?? {});
      setError(err.fields && Object.keys(err.fields).length ? null : err.message);
      setBusy(false);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title={sprintId ? 'Edit sprint' : 'New sprint'}
        subtitle="A sprint is a short, fixed period with one goal. Add tasks to it afterwards."
        action={
          <Link to={sprintId ? `/sprints/${sprintId}` : '/sprints'} className={styles.back}>
            <Undo2 size={18} strokeWidth={1.8} aria-hidden="true" />
            Back
          </Link>
        }
      />
      <Panel className={styles.formPanel}>
        {error && <p className={styles.error}>{error}</p>}
        {!values && !error && <p className={styles.muted}>Loading…</p>}
        {values && projects && (
          <form className={styles.form} onSubmit={submit} noValidate>
            {projects.length > 1 && !sprintId && (
              <Field id="sprint-projectId" label="Project" className={styles.full}>
                <Select id="sprint-projectId" size="md" block value={values.projectId} onChange={set('projectId')} options={projects.map((p) => ({ value: p.id, label: p.name }))} />
              </Field>
            )}
            <Field id="sprint-name" label="Name" required error={errors.name} className={styles.full}>
              <TextInput id="sprint-name" value={values.name} onChange={(e) => set('name')(e.target.value)} placeholder="Sprint 06" invalid={!!errors.name} autoFocus={!sprintId} />
            </Field>
            <Field id="sprint-goal" label="Goal" hint="One sentence: what the team will have working at the end." className={styles.full}>
              <TextArea id="sprint-goal" rows={2} value={values.goal} onChange={(e) => set('goal')(e.target.value)} />
            </Field>
            <Field id="sprint-startDate" label="Start date" required error={errors.startDate}>
              <TextInput id="sprint-startDate" type="date" value={values.startDate} onChange={(e) => set('startDate')(e.target.value)} invalid={!!errors.startDate} />
            </Field>
            <Field id="sprint-endDate" label="End date" required error={errors.endDate}>
              <TextInput id="sprint-endDate" type="date" value={values.endDate} onChange={(e) => set('endDate')(e.target.value)} invalid={!!errors.endDate} />
            </Field>
            {sprintId && (
              <Field id="sprint-status" label="Status">
                <Select id="sprint-status" size="md" block value={values.status} onChange={set('status')} options={Object.entries(SPRINT_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
              </Field>
            )}
            <div className={`${styles.full} ${styles.formActions}`}>
              <Button type="submit" variant="primary" disabled={busy}>
                {busy ? 'Saving…' : sprintId ? 'Save changes' : 'Create sprint'}
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => navigate(-1)}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </Panel>
    </div>
  );
}
