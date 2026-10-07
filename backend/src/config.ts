import { loadConfig } from './load-config.js';

export { LOG_LEVELS } from './load-config.js';

/** The app's configuration, from the environment and the `db_password` secret. */
export const CONFIG = loadConfig(process.env);
