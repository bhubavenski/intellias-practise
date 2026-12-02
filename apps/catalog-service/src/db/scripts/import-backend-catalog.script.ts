/**
 * Copies the catalog that the backend kept, before catalog-service took it over, into
 * catalog-service's database (see import-backend-catalog.ts). `catalog-migrate` runs it in Compose
 * before the backend's migrations, one of which drops the backend's reviews; running it again
 * changes nothing. BACKEND_DB_NAME names the backend's database, on the same server as
 * catalog-service's. Run with `pnpm run db:import-backend-catalog`.
 */

import { logger } from '@library-community/service-lib';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { CONFIG } from '../../config.ts';
import { db } from '../db.ts';
import { importBackendCatalog, type BackendDb } from '../import-backend-catalog.ts';

const backendDbName = process.env.BACKEND_DB_NAME;
if (backendDbName === undefined) {
  throw new Error("Set BACKEND_DB_NAME to the name of the backend's database, e.g. postgres");
}

const backendDb = new Kysely<BackendDb>({
  dialect: new PostgresDialect({
    pool: new Pool({
      host: CONFIG.DB_HOST,
      port: CONFIG.DB_PORT,
      database: backendDbName,
      user: CONFIG.DB_USERNAME,
      password: CONFIG.DB_PASSWORD,
    }),
  }),
});

try {
  const summary = await importBackendCatalog(backendDb, db);
  logger.info("[db] imported the backend's catalog", { database: backendDbName, ...summary });
} finally {
  await backendDb.destroy();
  await db.destroy();
}
