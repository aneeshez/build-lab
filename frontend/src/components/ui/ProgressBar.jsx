/** Thin pill bar, filled up to `value` (0-100). color: any CSS colour, defaults to the accent. */
export default function ProgressBar({ value, label, color = 'var(--accent)' }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={label}
      style={{ height: 8, borderRadius: 9999, background: 'var(--surface-chip)', overflow: 'hidden' }}
    >
      <div
        style={{
          width: `${pct}%`,
          height: '100%',
          borderRadius: 9999,
          background: color,
          transition: 'width 0.3s ease',
        }}
      />
    </div>
  );
}
