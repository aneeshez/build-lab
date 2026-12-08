import { api, clearToken, setToken } from './api';

/** Log in with a username (or college email) and password. Returns the user. */
export async function login(username, password) {
  const { token, user } = await api('/auth/login/', { method: 'POST', body: { username, password } });
  setToken(token);
  return user;
}

export async function logout() {
  try {
    await api('/auth/logout/', { method: 'POST' });
  } finally {
    clearToken();
  }
}

/** The signed-in user: { id, name, email, role, title, teamId, avatarColor } */
export const getMe = () => api('/me/');
