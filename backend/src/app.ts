import { sql } from 'kysely';
import knexConfig from '../knexfile.ts';
import { CONFIG } from './config.js';
import { createApp } from './create-app.js';
import { db } from './db/db.js';
import { findPendingMigrations } from './db/pending-migrations.ts';
import { logger } from './lib/logger.ts';
import { objectStorage } from './storage.ts';

logger.info('[app] starting', { inContainer: CONFIG.IN_CONTAINER });

await setupDbConnection();
await checkPendingMigrations();
await setupObjectStorage();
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

  logger.error('[db] migrations are pending: run npm run db:migrate', { pending });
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
