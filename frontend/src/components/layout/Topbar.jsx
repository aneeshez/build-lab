import { useEffect, useRef, useState } from 'react';
import { Search, Calendar, ChevronDown, Bell, Check } from 'lucide-react';
import { IconButton } from '../ui';
import styles from './Topbar.module.css';

/**
 * Search on the left (shown when onSearchChange is given); date range and notifications on the right.
 * - children: extra controls placed after the search (e.g. filters)
 * - dateOptions + onDateChange: turn the date pill into a dropdown
 * - notifications: list of strings shown when the bell is clicked
 */
export default function Topbar({
  searchPlaceholder = 'Search',
  searchValue,
  onSearchChange,
  children,
  dateRange,
  dateOptions,
  onDateChange,
  notifications = [],
}) {
  const [open, setOpen] = useState(null); // null | 'date' | 'notice'
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const toggle = (name) => setOpen((current) => (current === name ? null : name));

  return (
    <div className={styles.topbar}>
      <div className={styles.left}>
        {onSearchChange && (
        <label className={styles.search}>
          <Search size={17} strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">{searchPlaceholder}</span>
          <input
            type="search"
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </label>
        )}
        {children}
      </div>

      <div className={styles.right} ref={ref}>
        {dateRange && (
          <div className={styles.anchor}>
            <button
              type="button"
              className={styles.date}
              onClick={dateOptions ? () => toggle('date') : undefined}
              aria-haspopup={dateOptions ? 'menu' : undefined}
              aria-expanded={dateOptions ? open === 'date' : undefined}
            >
              <Calendar size={19} strokeWidth={1.8} aria-hidden="true" />
              <span>{dateRange}</span>
              <ChevronDown size={17} strokeWidth={1.8} aria-hidden="true" />
            </button>
            {open === 'date' && (
              <div className={styles.menu} role="menu">
                {dateOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="menuitemradio"
                    aria-checked={option === dateRange}
                    onClick={() => {
                      onDateChange?.(option);
                      setOpen(null);
                    }}
                  >
                    {option}
                    {option === dateRange && <Check size={16} strokeWidth={1.8} aria-hidden="true" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className={styles.anchor}>
          <IconButton
            icon={Bell}
            label="Notifications"
            dot={notifications.length > 0}
            aria-expanded={open === 'notice'}
            onClick={() => toggle('notice')}
          />
          {open === 'notice' && (
            <div className={`${styles.menu} ${styles.notice}`}>
              <p className={styles.menuTitle}>Notifications</p>
              {notifications.length ? (
                <ul>
                  {notifications.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              ) : (
                <p className={styles.menuEmpty}>You're all caught up.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
