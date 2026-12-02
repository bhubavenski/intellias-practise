import { EVENT_QUEUES, logger, type EventQueue } from '@library-community/service-lib';
import { Queue } from 'bullmq';
import { sql } from 'kysely';
import knexConfig from '../knexfile.ts';
import { CONFIG } from './config.ts';
import { createApp } from './create-app.ts';
import { db } from './db/db.ts';
import { findPendingMigrations } from './db/pending-migrations.ts';
import { createOutboxRelay, createOutboxRepo } from './features/outbox/index.ts';
import { redis } from './redis.ts';

/** How long the outbox relay waits after a round before it looks for new events. */
const OUTBOX_RELAY_INTERVAL_MS = 1_000;

logger.info('[app] starting');

await setupDbConnection();
await checkPendingMigrations();
connectRedis();
const outbox = startOutboxRelay();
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

/**
 * Starts connecting to Redis, which keeps the rate limits' counts and the queues of the events,
 * without waiting for it. A Redis that can't be reached doesn't stop the service: ioredis logs each
 * failed attempt and tries again until Redis answers.
 */
function connectRedis() {
  redis.on('ready', () => logger.info('[redis] connected', { url: CONFIG.REDIS_URL }));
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
      queue.on('error', (error) => logger.error('[outbox] a queue failed', { queue: name, error }));
      return [name, queue];
    })
  ) as Record<EventQueue, Queue>;
  const relay = createOutboxRelay({ outboxRepo: createOutboxRepo(db), eventQueues });
  redis.once('ready', () => {
    relay.start(OUTBOX_RELAY_INTERVAL_MS);
    logger.info('[outbox] relay started', { intervalMs: OUTBOX_RELAY_INTERVAL_MS });
  });
  return { relay, eventQueues: Object.values(eventQueues) };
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
        await outbox.relay.stop();
        for (const queue of outbox.eventQueues) await queue.close();
        logger.info('[outbox] relay stopped');
        await db.destroy();
        logger.info('[db] connections closed');
        await redis.quit();
        logger.info('[redis] connection closed');
      } finally {
        process.exit(0);
      }
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
