/**
 * Copies the images that core-service stored, before media-service took the uploads over, into
 * media-service's database, so that media-service serves them too. Run it once in an environment
 * that has such images, with `pnpm run db:import-core-images`; running it again changes nothing.
 * CORE_DB_NAME names core-service's database, on the same server as media-service's.
 */

import { logger } from '@library-community/service-lib';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { CONFIG } from '../../config.ts';
import { objectStorage } from '../../storage.ts';
import { db } from '../db.ts';
import { importCoreImages, type CoreDb } from '../import-core-images.ts';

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
  const summary = await importCoreImages(coreDb, db, objectStorage);
  logger.info("[db] imported core-service's images", { database: coreDbName, ...summary });
} finally {
  await coreDb.destroy();
  await db.destroy();
}
