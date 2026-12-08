import styles from './Field.module.css';

/** Form row: label, the control, then a hint or an error. `id` links the label to the control. */
export function Field({ id, label, required = false, hint, error, className = '', children }) {
  return (
    <div className={`${styles.field} ${className}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required && <span className={styles.required}> (required)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className={styles.hint}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** 40px pill text input. Pass `invalid` to show the error border. */
export function TextInput({ invalid = false, className = '', ...rest }) {
  return (
    <input
      className={`${styles.input} ${invalid ? styles.invalid : ''} ${className}`}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid && rest.id ? `${rest.id}-error` : undefined}
      {...rest}
    />
  );
}

export function TextArea({ invalid = false, className = '', rows = 4, ...rest }) {
  return (
    <textarea
      rows={rows}
      className={`${styles.input} ${styles.textarea} ${invalid ? styles.invalid : ''} ${className}`}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid && rest.id ? `${rest.id}-error` : undefined}
      {...rest}
    />
  );
}
