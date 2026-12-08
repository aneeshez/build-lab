import { ChevronDown } from 'lucide-react';
import styles from './Select.module.css';

/**
 * Pill dropdown. options: [{ value, label }]
 * size: 'lg' (48, top bar) | 'md' (40, forms and cards). block: full width.
 * label: read by screen readers; leave it out when a <Field> label points at `id`.
 */
export default function Select({ id, value, onChange, options, label, size = 'lg', block = false, disabled, className = '' }) {
  return (
    <label className={`${styles.wrap} ${styles[size]} ${block ? styles.block : ''} ${className}`}>
      {label && <span className="sr-only">{label}</span>}
      <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={17} strokeWidth={1.8} aria-hidden="true" />
    </label>
  );
}
