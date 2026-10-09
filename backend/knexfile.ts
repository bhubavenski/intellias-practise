import type { Knex } from 'knex';
import { CONFIG } from './src/config.ts';

const config: { [key: string]: Knex.Config } = {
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
  },
};

export default config;
