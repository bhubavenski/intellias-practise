import { loadServerConfig } from './load-config';

/**
 * The settings that the frontend's server reads from its environment when it starts, unlike the
 * `VITE_*` ones, which the build inlines: one image runs with them on or off.
 */
export const SERVER_CONFIG = loadServerConfig(process.env);
