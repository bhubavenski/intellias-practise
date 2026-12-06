import { Client, type ClientConfig } from 'pg';
import { logger } from './logger.ts';

/** The database that every Postgres server has, which the function connects to. */
const MAINTENANCE_DATABASE = 'postgres';

/**
 * Creates the database `connection.database` when the server doesn't have it, and does nothing
 * otherwise. Postgres creates only the database of POSTGRES_DB, and only when its volume is empty, so
 * each service creates its own database with this before its migrations. It connects to the
 * `postgres` database with the rest of `connection`.
 *
 * @example
 * await createDatabaseIfMissing({ ...connection, database: 'catalog' });
 * // creates `catalog`, and the second call does nothing, since `catalog` exists
 * await createDatabaseIfMissing({ ...connection, database: 'catalog' });
 */
export async function createDatabaseIfMissing(
  connection: ClientConfig & { database: string }
): Promise<void> {
  const client = new Client({ ...connection, database: MAINTENANCE_DATABASE });
  await client.connect();
  try {
    const existing = await client.query('select 1 from pg_database where datname = $1', [
      connection.database,
    ]);
    if (existing.rowCount === 0) {
      await client.query(`create database ${client.escapeIdentifier(connection.database)}`);
      logger.info('[db] created the database', { database: connection.database });
    } else {
      logger.info('[db] the database exists', { database: connection.database });
    }
  } finally {
    await client.end();
  }
}
