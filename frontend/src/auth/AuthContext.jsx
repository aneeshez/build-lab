import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { can as roleCan } from '../config/permissions';
import { getToken } from '../services/api';
import { getMe, login as apiLogin, logout as apiLogout } from '../services/authService';

/*
 * The signed-in user, loaded from Django (GET /api/me/) when the app opens.
 * useAuth() gives { user, loading, can(permission), login(username, password), logout(), refreshUser() }.
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => !!getToken());

  useEffect(() => {
    if (getToken()) {
      getMe()
        .then(setUser)
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
    }
    // api.js fires this when the server says the token is no longer valid.
    const onLoggedOut = () => setUser(null);
    window.addEventListener('buildlab:logged-out', onLoggedOut);
    return () => window.removeEventListener('buildlab:logged-out', onLoggedOut);
  }, []);

  const login = useCallback(async (username, password) => setUser(await apiLogin(username, password)), []);
  const logout = useCallback(async () => {
    await apiLogout().catch(() => {});
    setUser(null);
  }, []);
  const refreshUser = useCallback(() => getMe().then(setUser), []);

  const value = useMemo(
    () => ({ user, loading, can: (permission) => roleCan(user, permission), login, logout, refreshUser }),
    [user, loading, login, logout, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}
