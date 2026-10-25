import { loadConfig } from './load-config.ts';

/** The app's configuration, from the environment and the `db_password` and `jwt_secret` secrets. */
export const CONFIG = loadConfig(process.env);
