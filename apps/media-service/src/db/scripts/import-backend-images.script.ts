/**
 * Copies the images that the backend stored, before media-service took the uploads over, into
 * media-service's database, so that media-service serves them too. Run it once in an environment
 * that has such images, with `pnpm run db:import-backend-images`; running it again changes nothing.
 * BACKEND_DB_NAME names the backend's database, on the same server as media-service's.
 */

import { logger } from '@library-community/service-lib';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { CONFIG } from '../../config.ts';
import { objectStorage } from '../../storage.ts';
import { db } from '../db.ts';
import { importBackendImages, type BackendDb } from '../import-backend-images.ts';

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
  const summary = await importBackendImages(backendDb, db, objectStorage);
  logger.info("[db] imported the backend's images", { database: backendDbName, ...summary });
} finally {
  await backendDb.destroy();
  await db.destroy();
}
