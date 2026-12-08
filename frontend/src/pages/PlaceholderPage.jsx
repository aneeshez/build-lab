import PageHeader from '../components/layout/PageHeader';
import { Panel } from '../components/ui';

/** Stand-in for pages other team members are building. */
export default function PlaceholderPage({ title }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingTop: 72 }}>
      <PageHeader title={title} subtitle="This page is being built by another team member." />
      <Panel>
        <p style={{ color: 'var(--ink-secondary)' }}>Coming soon.</p>
      </Panel>
    </div>
  );
}
