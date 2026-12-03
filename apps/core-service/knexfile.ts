import type { Knex } from 'knex';
import { CONFIG } from './src/config.ts';

const appConfig = {
  client: 'pg',
  connection: {
    host: CONFIG.DB_HOST,
    port: CONFIG.DB_PORT,
    database: CONFIG.DB_NAME,
    user: CONFIG.DB_USERNAME,
    password: CONFIG.DB_PASSWORD,
  },
  migrations: { directory: './src/db/migrations' },
};

const config = {
  development: appConfig,
  // The knex CLI picks the environment from NODE_ENV, which the production image sets.
  production: appConfig,
} satisfies Record<string, Knex.Config>;

export default config;
