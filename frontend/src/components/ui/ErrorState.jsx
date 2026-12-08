import { RotateCcw } from 'lucide-react';
import Button from './Button';
import Panel from './Panel';

/** A failed load: what went wrong, and a Try again button. */
export default function ErrorState({ message, onRetry, title = "Couldn't load this page" }) {
  return (
    <Panel>
      <div role="alert" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <p style={{ color: 'var(--danger)', fontWeight: 500 }}>{title}</p>
          <p style={{ marginTop: 4, color: 'var(--ink-secondary)' }}>{message}</p>
        </div>
        {onRetry && (
          <Button variant="outline" icon={RotateCcw} onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </Panel>
  );
}
