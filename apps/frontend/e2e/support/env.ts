/** The frontend, as the browser opens it. It has to be the origin the API allows (`CORS_ORIGIN`). */
export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';

/** The API the frontend calls: the frontend's `VITE_API_URL`. */
export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3000';
