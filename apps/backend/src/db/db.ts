import { Kysely, PostgresDialect, type LogEvent } from 'kysely';
import { Pool, type DatabaseError } from 'pg';
import { CONFIG } from '../config.js';
import { logger } from '../lib/logger.ts';
import { getCurrentLogger } from '../lib/middleware/global-logger.ts';
import type { DB } from './generated/schema.generated.js';

const pool = new Pool({
  host: CONFIG.DB_HOST,
  port: CONFIG.DB_PORT,
  database: CONFIG.DB_NAME,
  user: CONFIG.DB_USERNAME,
  password: CONFIG.DB_PASSWORD,
});
pool.on('error', logLostIdleConnection);

export const db = new Kysely<DB>({
  dialect: new PostgresDialect({ pool }),
  log: logQuery,
});

/**
 * pg emits `error` on the pool when the server closes a connection that no query is using, e.g.
 * when the database restarts, and Node stops the process on an `error` that nothing listens to.
 * The pool drops that connection and opens a new one for the next query.
 */
function logLostIdleConnection(error: DatabaseError | NodeJS.ErrnoException) {
  logger.error('[db] lost an idle connection', {
    error: { message: error.message, code: error.code },
  });
}

function logQuery(event: LogEvent) {
  const { logger, logContext } = getCurrentLogger();
  const source = { file: 'db.ts' };
  const context = { ...logContext, sql: event.query.sql, ms: event.queryDurationMillis };

  if (event.level === 'error') logger.debug('Query failed', { source, context, error: event.error });
  else logger.debug('Query', { source, context });
}
