import { sql, type Kysely } from 'kysely';
import { ResultAsync, type Result } from 'neverthrow';
import type { DB } from '../../db/generated/schema.generated.ts';
import { getCurrentLogger } from '../../lib/middleware/global-logger.ts';
import { DATABASE_UNREACHABLE, type DatabaseUnreachable } from './health.errors.ts';

export function createHealthRepo(db: Kysely<DB>) {
  return {
    /**
     * Runs `select 1`. Any failure, such as a refused connection or a wrong password, is logged
     * and returned as `DATABASE_UNREACHABLE`.
     */
    async pingDatabase(): Promise<Result<void, DatabaseUnreachable>> {
      return ResultAsync.fromPromise(sql`select 1`.execute(db), logUnreachable).map(
        () => undefined
      );
    },
  };
}

function logUnreachable(error: unknown): DatabaseUnreachable {
  const { logger, logContext } = getCurrentLogger();
  logger.warn('The database does not answer', {
    source: { file: 'health.repo.ts' },
    context: logContext,
    error,
  });
  return DATABASE_UNREACHABLE;
}
