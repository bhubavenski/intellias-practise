import { err, ok, type Result } from 'neverthrow';
import type { Transaction } from 'kysely';

import { db } from '../../db/db.js';
import { logger } from '../logger.js';
import type { DB } from '../../db/schema.generated.ts';

/** Thrown with an err Result's error, so that Kysely rolls the transaction back. */
class Rollback<E> {
  constructor(readonly error: E) {}
}

/** The `type` of a RepoError-like error, for logging without its data. */
function errorTypeOf(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'type' in error ? error.type : undefined;
}

/**
 * Use to run several repo calls in one transaction; pass `trx` to them with `repo.withDb(trx)`.
 * @param work the repo calls; returning `err` or throwing rolls back
 * @returns `work`'s Result, after the commit or the rollback
 */
export async function transaction<T, E>(
  work: (trx: Transaction<DB>) => Promise<Result<T, E>>
): Promise<Result<T, E>> {
  try {
    const value = await db.transaction().execute(async (trx) => {
      const result = await work(trx);
      if (result.isErr()) throw new Rollback(result.error);
      return result.value;
    });
    return ok(value);
  } catch (caught) {
    if (caught instanceof Rollback) {
      logger.debug('[transaction] rolled back, the work returned an err', {
        errorType: errorTypeOf(caught.error),
      });
      return err(caught.error as E);
    }
    throw caught;
  }
}
