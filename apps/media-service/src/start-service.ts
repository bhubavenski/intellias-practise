import {
  checkDbConnection,
  checkPendingMigrations,
  closeServer,
  listen,
  logger,
  MEDIA_SERVICE_QUEUE,
  type RunningService,
  type StartupError,
} from '@library-community/service-lib';
import { Redis } from 'ioredis';
import { err, ok, type Result } from 'neverthrow';
import knexConfig from '../knexfile.ts';
import { CONFIG } from './config.ts';
import { createApp } from './create-app.ts';
import { db } from './db/db.ts';
import { createImageRepo } from './features/image/image.repo.ts';
import { createImageService } from './features/image/image.service.ts';
import { createImageWorker } from './features/image/image.worker.ts';
import { objectStorage } from './storage.ts';

/**
 * Starts media-service on the port, or on a free one for port `0`. A database or a storage that
 * can't be reached is thrown. Redis may be down: the worker connects when Redis comes back, and
 * reads the events that waited.
 *
 * @example
 * const service = (await startService(3000))._unsafeUnwrap();
 * await service.stop(); // closes the server and the worker
 * await startService(3000); // err({ type: 'PENDING_MIGRATIONS', pending }) before db:migrate
 * await startService(3000); // err(PORT_IN_USE) while another process listens on 3000
 */
export async function startService(port: number): Promise<Result<RunningService, StartupError>> {
  logger.info('[app] starting');
  await checkDbConnection(db);
  const migrationsCheck = await checkPendingMigrations(knexConfig.development);
  if (migrationsCheck.isErr()) return err(migrationsCheck.error);
  await setupObjectStorage();

  const listening = await listen(createApp(), port);
  if (listening.isErr()) return err(listening.error);
  const server = listening.value;
  const imageWorker = startImageWorker();

  return ok({
    server,
    async stop() {
      await closeServer(server);
      logger.info('[http] server closed, port released');
      await imageWorker.worker.close();
      await imageWorker.connection.quit();
      logger.info('[events] worker closed');
    },
  });
}

/** Creates the bucket on the first start, and throws when the storage can't be reached. */
async function setupObjectStorage() {
  try {
    await objectStorage.ensureBucket();
    logger.info('[storage] bucket ready', { bucket: CONFIG.STORAGE_BUCKET });
  } catch (error) {
    logger.error('[storage] connection failed', { endpoint: CONFIG.STORAGE_ENDPOINT, error });
    throw error;
  }
}

/** Deletes the images of the users that core-service deletes, as the service's queue tells. */
function startImageWorker() {
  // A worker waits on Redis without a time limit, which BullMQ needs this option for.
  const connection = new Redis(CONFIG.REDIS_URL, { maxRetriesPerRequest: null });
  const imageService = createImageService({ imageRepo: createImageRepo(db), objectStorage });
  const worker = createImageWorker(imageService, { connection });
  logger.info('[events] worker started', { queue: MEDIA_SERVICE_QUEUE });
  return { worker, connection };
}
