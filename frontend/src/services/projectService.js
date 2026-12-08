import { api, query } from './api';

/*
 * Projects (one team each). Django only returns the projects the user works in:
 * admins all, mentors the ones they mentor, students their team's.
 * Project: { id, name, teamName, mentorId, members, sentBack, color, description, counts: { todo, in_progress, ... } }
 */
export const listProjects = (filters = {}) => api(`/projects/${query({ mentor: filters.mentorId })}`);

export const getProject = (id) => api(`/projects/${id}/`);

/** Admin: create a project. values: { name, teamName, mentorId, description, color } */
export const createProject = (values) => api('/projects/', { method: 'POST', body: values });

/** patch: { mentorId } (admin) or { description } (the project's mentor) */
export const updateProject = (id, patch) => api(`/projects/${id}/`, { method: 'PATCH', body: patch });
