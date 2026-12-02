export const BACKEND_UNAVAILABLE: BackendUnavailable = { type: 'BACKEND_UNAVAILABLE' };

/** The backend couldn't be reached, didn't answer in time, or failed with a 5xx. */
export type BackendUnavailable = { type: 'BACKEND_UNAVAILABLE' };
