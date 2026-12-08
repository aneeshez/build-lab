import { API_BASE_URL } from '../config/app';

/*
 * The one place the app talks to Django.
 * - Sends the login token (saved by authService.login) as "Authorization: Token <key>".
 * - Throws an Error with a readable message. For form errors, error.fields = { field: 'message' }.
 * - On 401 (token missing or expired) it forgets the token and tells the app to show the login page.
 */
const TOKEN_KEY = 'buildlab.token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export async function api(path, { method = 'GET', body } = {}) {
  const token = getToken();
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Token ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Is the Django backend running (python manage.py runserver)?");
  }

  if (response.status === 401) {
    clearToken();
    window.dispatchEvent(new Event('buildlab:logged-out'));
    throw new Error('Please log in again.');
  }
  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const fields = data && !data.detail ? Object.fromEntries(Object.entries(data).map(([k, v]) => [k, [].concat(v)[0]])) : {};
    const error = new Error(data?.detail ?? Object.values(fields)[0] ?? `Request failed (${response.status}).`);
    error.status = response.status;
    error.fields = fields;
    throw error;
  }
  return data;
}

/** "?a=1&b=2" from an object, skipping empty values and "all". */
export const query = (params) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v && v !== 'all'));
  return q.toString() ? `?${q}` : '';
};
