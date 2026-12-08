import { api, query } from './api';

// Sprint: { id, projectId, name, goal, startDate, endDate, status: 'planned' | 'active' | 'completed', counts }

/** filters: { projectIds: [] } */
export const listSprints = (filters = {}) => api(`/sprints/${query({ project: filters.projectIds?.join(',') })}`);

export const getSprint = (id) => api(`/sprints/${id}/`);

export const createSprint = (values) => api('/sprints/', { method: 'POST', body: values });

/** Starting a sprint completes the project's other active sprint. */
export const updateSprint = (id, patch) => api(`/sprints/${id}/`, { method: 'PATCH', body: patch });
