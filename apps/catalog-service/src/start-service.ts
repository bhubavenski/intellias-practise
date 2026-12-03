import {
  CATALOG_SERVICE_QUEUE,
  checkDbConnection,
  checkPendingMigrations,
  closeServer,
  listen,
  logger,
  type RunningService,
  type StartupError,
} from '@library-community/service-lib';
import { Redis } from 'ioredis';
import { err, ok, type Result } from 'neverthrow';
import knexConfig from '../knexfile.ts';
import { CONFIG } from './config.ts';
import { createApp } from './create-app.ts';
import { db } from './db/db.ts';
import { createCoreServiceClient } from './features/core-service-client/index.ts';
import { createUserRepo, createUserService, createUserWorker } from './features/user/index.ts';

/**
 * Starts catalog-service on the port, or on a free one for port `0`. A database that can't be
 * reached is thrown. Redis may be down: the worker connects when Redis comes back, and reads the
 * events that waited.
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

  const listening = await listen(createApp(), port);
  if (listening.isErr()) return err(listening.error);
  const server = listening.value;
  const userWorker = startUserWorker();

  return ok({
    server,
    async stop() {
      await closeServer(server);
      logger.info('[http] server closed, port released');
      await userWorker.worker.close();
      await userWorker.connection.quit();
      logger.info('[events] worker closed');
    },
  });
}

/** Keeps the copy of the users as core-service changes and deletes them, as the queue tells. */
function startUserWorker() {
  // A worker waits on Redis without a time limit, which BullMQ needs this option for.
  const connection = new Redis(CONFIG.REDIS_URL, { maxRetriesPerRequest: null });
  const coreServiceClient = createCoreServiceClient({
    baseUrl: CONFIG.CORE_SERVICE_URL,
    timeoutMs: CONFIG.CORE_SERVICE_TIMEOUT_MS,
  });
  const userService = createUserService({ userRepo: createUserRepo(db), coreServiceClient });
  const worker = createUserWorker(userService, { connection });
  logger.info('[events] worker started', { queue: CATALOG_SERVICE_QUEUE });
  return { worker, connection };
}
