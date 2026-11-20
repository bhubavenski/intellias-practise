import { loadConfig } from './load-config';

/** The app's configuration, from the `VITE_*` variables, which Vite inlines at build time. */
export const CONFIG = loadConfig(import.meta.env);
