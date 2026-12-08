import { useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/ui';
import styles from './LoginPage.module.css';

// Shown only while developing (npm run dev), never in a production build.
const DEMO = [
  ['meera', 'Admin'],
  ['rahul', 'Mentor'],
  ['ananya', 'Student'],
];

/** Login screen from the design: a hero panel with the headline and a 52px form. */
export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const signIn = async (name, pass) => {
    if (!name.trim() || !pass) {
      setError('Enter your username and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(name.trim(), pass);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  const submit = (e) => {
    e.preventDefault();
    signIn(username, password);
  };

  return (
    <div className={styles.page}>
      <div className={styles.frame}>
        <section className={styles.hero} aria-hidden="true">
          <Logo />
          <p className={styles.headline}>Every project, every stage, in one place.</p>
          <p className={styles.sub}>Sprints, tasks and reviews for final-year projects.</p>
        </section>

        <section className={styles.panel}>
          <h1 className={styles.title}>Log in</h1>
          <p className={styles.subtitle}>Use your college username or email.</p>

          <form className={styles.form} onSubmit={submit} noValidate>
            <label className={styles.label} htmlFor="login-username">
              Username or college email
            </label>
            <div className={styles.input}>
              <Mail size={18} strokeWidth={1.8} aria-hidden="true" />
              <input
                id="login-username"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="you@college.edu.in"
              />
            </div>

            <label className={styles.label} htmlFor="login-password">
              Password
            </label>
            <div className={styles.input}>
              <Lock size={18} strokeWidth={1.8} aria-hidden="true" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}

            <button type="submit" className={styles.submit} disabled={busy}>
              {busy ? 'Logging in…' : 'Log in'}
            </button>
          </form>

          {import.meta.env.DEV && (
            <div className={styles.demo}>
              <p>Demo accounts from python manage.py seed_demo (password buildlab123). Click one to log in:</p>
              <div>
                {DEMO.map(([name, role]) => (
                  <button key={name} type="button" disabled={busy} onClick={() => signIn(name, 'buildlab123')}>
                    {name} · {role}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
