import {
  checkDbConnection,
  checkPendingMigrations,
  closeServer,
  EVENT_QUEUES,
  listen,
  logger,
  type EventQueue,
  type RunningService,
  type StartupError,
} from '@library-community/service-lib';
import { Queue } from 'bullmq';
import { err, ok, type Result } from 'neverthrow';
import knexConfig from '../knexfile.ts';
import { createApp } from './create-app.ts';
import { db } from './db/db.ts';
import { createOutboxRelay, createOutboxRepo } from './features/outbox/index.ts';
import { isLoggedConnectionError, redis } from './redis.ts';

/** How long the outbox relay waits after a round before it looks for new events. */
const OUTBOX_RELAY_INTERVAL_MS = 1_000;

/**
 * Starts core-service on the port, or on a free one for port `0`. A database that can't be reached
 * is thrown. Redis may be down: the service serves without it, and the outbox's events wait until
 * it answers.
 *
 * @example
 * const service = (await startService(3000))._unsafeUnwrap();
 * await service.stop(); // closes the server, the outbox relay and the Redis connection
 * await startService(3000); // err({ type: 'PENDING_MIGRATIONS', pending }) before db:migrate
 * await startService(3000); // err(PORT_IN_USE) while another process listens on 3000
 */
export async function startService(port: number): Promise<Result<RunningService, StartupError>> {
  logger.info('[app] starting');
  await checkDbConnection(db);
  const migrationsCheck = await checkPendingMigrations(knexConfig.development);
  if (migrationsCheck.isErr()) return err(migrationsCheck.error);

  connectRedis();
  const listening = await listen(createApp(), port);
  if (listening.isErr()) {
    await redis.quit();
    return err(listening.error);
  }
  const server = listening.value;
  const outbox = startOutboxRelay();

  return ok({
    server,
    async stop() {
      await closeServer(server);
      logger.info('[http] server closed, port released');
      await outbox.stop();
      logger.info('[outbox] relay stopped');
      await redis.quit();
      logger.info('[redis] connection closed');
    },
  });
}

/**
 * Starts connecting to Redis, which keeps the rate limits' counts and the queues of the events,
 * without waiting for it. A Redis that can't be reached doesn't stop the service: ioredis logs each
 * failed attempt and tries again until Redis answers.
 */
function connectRedis() {
  // The redis error listener has logged why the attempt failed.
  redis.connect().catch(() => {});
}

/**
 * Sends the outbox's events to the queues of the services that read them, through the Redis
 * connection of the rate limits, from the moment Redis first answers. A failed round is logged, and
 * the next round sends its events.
 *
 * Runs after connectRedis(): a queue made before it would connect by itself, and a first attempt
 * that fails would leave the queue unable to add jobs even once Redis answers.
 */
function startOutboxRelay() {
  const eventQueues = Object.fromEntries(
    EVENT_QUEUES.map((name) => {
      const queue = new Queue(name, { connection: redis });
      queue.on('error', (error) => {
        if (isLoggedConnectionError(error)) return;
        logger.error('[outbox] a queue failed', { queue: name, error });
      });
      return [name, queue];
    })
  ) as Record<EventQueue, Queue>;
  const relay = createOutboxRelay({ outboxRepo: createOutboxRepo(db), eventQueues });
  redis.once('ready', startRelay);

  return {
    async stop() {
      redis.off('ready', startRelay);
      await relay.stop();
      for (const queue of Object.values(eventQueues)) await queue.close();
    },
  };

  function startRelay() {
    relay.start(OUTBOX_RELAY_INTERVAL_MS);
    logger.info('[outbox] relay started', { intervalMs: OUTBOX_RELAY_INTERVAL_MS });
  }
}
