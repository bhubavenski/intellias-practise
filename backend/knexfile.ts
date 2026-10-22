import type { Knex } from 'knex';
import { CONFIG } from './src/config.ts';

const connection = {
  host: CONFIG.DB_HOST,
  port: CONFIG.DB_PORT,
  database: CONFIG.DB_NAME,
  user: CONFIG.DB_USERNAME,
  password: CONFIG.DB_PASSWORD,
};

const migrations = { directory: './src/db/migrations' };

const appConfig = {
  client: 'pg',
  connection,
  migrations,
  seeds: {
    directory: './src/db/seeds',
  },
};

const config = {
  development: appConfig,
  // The knex CLI picks the environment from NODE_ENV, which the production image sets.
  production: appConfig,
  // Made-up readers, posts and comments to work with locally, by `npm run db:seed:demo`.
  demo: {
    client: 'pg',
    connection,
    migrations,
    seeds: {
      directory: './src/db/demo-seeds',
    },
  },
} satisfies Record<string, Knex.Config>;

export default config;
