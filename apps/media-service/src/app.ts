import { logger, MEDIA_SERVICE_QUEUE } from '@library-community/service-lib';
import { Redis } from 'ioredis';
import { sql } from 'kysely';
import knexConfig from '../knexfile.ts';
import { CONFIG } from './config.ts';
import { createApp } from './create-app.ts';
import { db } from './db/db.ts';
import { findPendingMigrations } from './db/pending-migrations.ts';
import { createImageRepo } from './features/image/image.repo.ts';
import { createImageService } from './features/image/image.service.ts';
import { createImageWorker } from './features/image/image.worker.ts';
import { objectStorage } from './storage.ts';

logger.info('[app] starting');

await setupDbConnection();
await checkPendingMigrations();
await setupObjectStorage();
const imageWorker = startImageWorker();
setupServer();

/** Checks the connection at startup; the pool alone would only connect on the first request. */
async function setupDbConnection() {
  try {
    await sql`select 1`.execute(db);
    logger.info('[db] connected');
  } catch (error) {
    logger.error('[db] connection failed', { error });
    throw error;
  }
}

/** Stops before serving requests that would query tables the database doesn't have yet. */
async function checkPendingMigrations() {
  const pending = await findPendingMigrations(knexConfig.development);
  if (pending.length === 0) return;

  logger.error('[db] migrations are pending: run pnpm run db:migrate', { pending });
  process.exit(1);
}

/** Creates the bucket on the first start, and fails at startup when the storage can't be reached. */
async function setupObjectStorage() {
  try {
    await objectStorage.ensureBucket();
    logger.info('[storage] bucket ready', { bucket: CONFIG.STORAGE_BUCKET });
  } catch (error) {
    logger.error('[storage] connection failed', { endpoint: CONFIG.STORAGE_ENDPOINT, error });
    throw error;
  }
}

/**
 * Deletes the images of the users that core-service deletes, as the service's queue tells. The
 * service starts also while Redis is down: the worker connects when Redis comes back, and reads the
 * events that waited.
 */
function startImageWorker() {
  // A worker waits on Redis without a time limit, which BullMQ needs this option for.
  const connection = new Redis(CONFIG.REDIS_URL, { maxRetriesPerRequest: null });
  const imageService = createImageService({ imageRepo: createImageRepo(db), objectStorage });
  const worker = createImageWorker(imageService, { connection });
  logger.info('[events] worker started', { queue: MEDIA_SERVICE_QUEUE });
  return { worker, connection };
}

function setupServer() {
  const app = createApp();

  const port = CONFIG.APP_PORT;

  const server = app.listen(port, () => {
    logger.info('[http] listening', { port });
  });

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      logger.error('[http] port in use: stop the process using it or change APP_PORT', { port });
      process.exit(1);
    }

    throw error;
  });

  function shutdown(signal: string) {
    logger.info('[app] closing the server', { signal });
    server.close(async () => {
      logger.info('[http] server closed, port released');
      try {
        await imageWorker.worker.close();
        await imageWorker.connection.quit();
        logger.info('[events] worker closed');
        await db.destroy();
        logger.info('[db] connections closed');
      } finally {
        process.exit(0);
      }
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
