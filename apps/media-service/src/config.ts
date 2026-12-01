import { loadConfig } from './load-config.ts';

/** The service's configuration, from the environment and the secrets in `/run/secrets`. */
export const CONFIG = loadConfig(process.env);
