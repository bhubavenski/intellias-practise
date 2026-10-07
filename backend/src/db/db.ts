import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { CONFIG } from '../config.js';
import type { DB } from './schema.generated.js';
/** The app's query builder; connects on the first query. */
export const db = new Kysely<DB>({
  dialect: new PostgresDialect({
    pool: new Pool({
      host: CONFIG.DB_HOST,
      port: CONFIG.DB_PORT,
      database: CONFIG.DB_NAME,
      user: CONFIG.DB_USERNAME,
      password: CONFIG.DB_PASSWORD,
    }),
  }),
  log: ['query'],
});
