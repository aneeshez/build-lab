import { api } from './api';

/** Everything the Member details page needs (mentor of the student's team, or admin). */
export const getMemberDetails = (username) => api(`/members/${username}/`);
