import { loadEnv } from 'vite';
import { loadConfig, loadServerConfig } from './load-config.ts';

/** The Vite mode whose `.env` files to read, the first argument: `development` for `dev`, `production` for `build`. */
const mode = process.argv[2] ?? 'development';

loadConfig(loadEnv(mode, process.cwd(), 'VITE_'));
loadServerConfig(process.env);
