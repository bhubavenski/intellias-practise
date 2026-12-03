/**
 * Creates the database DB_NAME when the server doesn't have it, and does nothing otherwise. Postgres
 * creates only the database of POSTGRES_DB, and only when its volume is empty, so the service's own
 * database needs this before the migrations. Run with `pnpm run db:create`.
 */

import { logger } from '@library-community/service-lib';
import { Client } from 'pg';
import { CONFIG } from '../../config.ts';

/** The database that every Postgres server has, which the script connects to. */
const MAINTENANCE_DATABASE = 'postgres';

const client = new Client({
  host: CONFIG.DB_HOST,
  port: CONFIG.DB_PORT,
  database: MAINTENANCE_DATABASE,
  user: CONFIG.DB_USERNAME,
  password: CONFIG.DB_PASSWORD,
});

await client.connect();
try {
  const existing = await client.query('select 1 from pg_database where datname = $1', [
    CONFIG.DB_NAME,
  ]);
  if (existing.rowCount === 0) {
    await client.query(`create database ${client.escapeIdentifier(CONFIG.DB_NAME)}`);
    logger.info('[db] created the database', { database: CONFIG.DB_NAME });
  } else {
    logger.info('[db] the database exists', { database: CONFIG.DB_NAME });
  }
} finally {
  await client.end();
}
