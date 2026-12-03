/**
 * Copies the catalog that core-service kept, before catalog-service took it over, into
 * catalog-service's database (see import-core-catalog.ts). `catalog-migrate` runs it in Compose
 * before core-service's migrations, one of which drops core-service's reviews; running it again
 * changes nothing. CORE_DB_NAME names core-service's database, on the same server as
 * catalog-service's. Run with `pnpm run db:import-core-catalog`.
 */

import { logger } from '@library-community/service-lib';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { CONFIG } from '../../config.ts';
import { db } from '../db.ts';
import { importCoreCatalog, type CoreDb } from '../import-core-catalog.ts';

const coreDbName = process.env.CORE_DB_NAME;
if (coreDbName === undefined) {
  throw new Error("Set CORE_DB_NAME to the name of core-service's database, e.g. postgres");
}

const coreDb = new Kysely<CoreDb>({
  dialect: new PostgresDialect({
    pool: new Pool({
      host: CONFIG.DB_HOST,
      port: CONFIG.DB_PORT,
      database: coreDbName,
      user: CONFIG.DB_USERNAME,
      password: CONFIG.DB_PASSWORD,
    }),
  }),
});

try {
  const summary = await importCoreCatalog(coreDb, db);
  logger.info("[db] imported core-service's catalog", { database: coreDbName, ...summary });
} finally {
  await coreDb.destroy();
  await db.destroy();
}
