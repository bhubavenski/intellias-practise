/**
 * The frontend, as the browser opens it: the tests' own dev server, which sends the API's paths to
 * the gateway, or the running frontend that `E2E_BASE_URL` names, such as the production image
 * behind the gateway.
 */
export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';

export const STARTS_OWN_DEV_SERVER = process.env.E2E_BASE_URL === undefined;

/** The gateway that the dev server sends the API's paths to: the dev server's `GATEWAY_URL`. */
export const GATEWAY_URL = process.env.E2E_GATEWAY_URL ?? 'http://localhost:3000';

/** The API as the page calls it, on the frontend's origin. */
export const PAGE_API_URL = `${BASE_URL}/api`;

/** The API as the tests call it themselves, to set data up faster than the forms would. */
export const API_URL = `${GATEWAY_URL}/api`;
