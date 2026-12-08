import { api, query } from './api';

// User: { id (username), name, email, role: 'admin' | 'mentor' | 'student', title, teamId, avatarColor }

/** filters: { role, teamId } */
export const listUsers = (filters = {}) => api(`/users/${query({ role: filters.role, team: filters.teamId })}`);

/** Admin: add a person. values: { name, username, email, role, teamId, title, password } */
export const createUser = (values) => api('/users/', { method: 'POST', body: values });

/** Admin: change someone's role. */
export const updateUserRole = (id, role) => api(`/users/${id}/`, { method: 'PATCH', body: { role } });
