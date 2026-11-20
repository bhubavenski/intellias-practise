import { Kysely, PostgresDialect, type LogEvent } from 'kysely';
import { Pool } from 'pg';
import { CONFIG } from '../config.js';
import { getCurrentLogger } from '../lib/middleware/global-logger.ts';
import type { DB } from './generated/schema.generated.js';

export const db = new Kysely<DB>({
  dialect: new PostgresDialect({
    pool: new Pool({
      host: CONFIG.DB_HOST,
      port: CONFIG.DB_PORT,
      database: CONFIG.DB_NAME,
      user: CONFIG.DB_USERNAME,
      password: CONFIG.DB_PASSWORD,
    }),
  }),
  log: logQuery,
});

function logQuery(event: LogEvent) {
  const { logger, logContext } = getCurrentLogger();
  const source = { file: 'db.ts' };
  const context = { ...logContext, sql: event.query.sql, ms: event.queryDurationMillis };

  if (event.level === 'error') logger.debug('Query failed', { source, context, error: event.error });
  else logger.debug('Query', { source, context });
}
