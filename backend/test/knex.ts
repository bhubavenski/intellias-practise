import { knex, type Knex } from 'knex';
import type { Config } from '../src/load-config.js';

export function createTestKnex(config: Config): Knex {
  return knex({
    client: 'pg',
    connection: {
      host: config.DB_HOST,
      port: config.DB_PORT,
      database: config.DB_NAME,
      user: config.DB_USERNAME,
      password: config.DB_PASSWORD,
    },
    migrations: {
      directory: './src/db/migrations',
    },
  });
}
