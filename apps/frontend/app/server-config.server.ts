import { loadServerConfig } from './load-config';

/** The settings that the frontend's server reads from its environment when it starts. */
export const SERVER_CONFIG = loadServerConfig(process.env);
