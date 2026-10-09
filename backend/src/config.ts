import { loadConfig } from './load-config.ts';

/** The app's configuration, from the environment and the `db_password` secret. */
export const CONFIG = loadConfig(process.env);
