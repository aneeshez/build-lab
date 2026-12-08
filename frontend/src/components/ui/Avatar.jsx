import styles from './Avatar.module.css';

export const getInitials = (name = '') =>
  name
    .replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

/** Initials avatar. color: 1-6 (avatar-1 ... avatar-6). */
export default function Avatar({ name, size = 40, color = 1, ring = false, className = '' }) {
  return (
    <span
      className={`${styles.avatar} ${ring ? styles.ring : ''} ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.32),
        background: `var(--avatar-${color})`,
      }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
