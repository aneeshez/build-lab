import { api } from './api';

/** Admin overview: batch, dates, and every project with its counts and mentor. */
export const getOverview = () => api('/overview/');
