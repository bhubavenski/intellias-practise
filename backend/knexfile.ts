import type { Knex } from 'knex';
import { CONFIG } from './src/config.ts';

const config = {
  development: {
    client: 'pg',
    connection: {
      host: CONFIG.DB_HOST,
      port: CONFIG.DB_PORT,
      database: CONFIG.DB_NAME,
      user: CONFIG.DB_USERNAME,
      password: CONFIG.DB_PASSWORD,
    },
    migrations: {
      directory: './src/db/migrations',
    },
    seeds: {
      directory: './src/db/seeds',
    },
  },
} satisfies Record<string, Knex.Config>;

export default config;
