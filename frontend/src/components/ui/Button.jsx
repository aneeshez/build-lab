import styles from './Button.module.css';

/**
 * Pill button.
 * variant: 'primary' | 'light' | 'outline' | 'danger'
 * size:    'lg' (52) | 'md' (40, default) | 'sm' (34, inside cards)
 */
export default function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  block = false,
  className = '',
  children,
  ...rest
}) {
  const classes = [styles.button, styles[variant], styles[size], block && styles.block, className]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={classes} {...rest}>
      {Icon && <Icon size={16} strokeWidth={1.8} aria-hidden="true" />}
      {children}
    </button>
  );
}
