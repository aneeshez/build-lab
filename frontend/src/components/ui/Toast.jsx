import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import styles from './Toast.module.css';

/*
 * Short messages in the bottom-right corner: "Task T-128 created", "Couldn't save: …".
 *   const toast = useToast();
 *   toast.success('Changes saved');
 *   toast.error('Could not save the task.');
 * Success messages close by themselves after 4 seconds, errors after 8 (or with the close button).
 */
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const close = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const show = useCallback(
    (text, tone) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-2), { id, text, tone }]);
      setTimeout(() => close(id), tone === 'success' ? 4000 : 8000);
    },
    [close],
  );
  const api = useMemo(() => ({ success: (text) => show(text, 'success'), error: (text) => show(text, 'error') }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={styles.stack} aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`${styles.toast} ${styles[t.tone]}`} role={t.tone === 'error' ? 'alert' : 'status'}>
            {t.tone === 'success' ? (
              <CircleCheck size={19} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <CircleAlert size={19} strokeWidth={1.8} aria-hidden="true" />
            )}
            <p>{t.text}</p>
            <button type="button" aria-label="Close message" onClick={() => close(t.id)}>
              <X size={16} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>.');
  return ctx;
}
