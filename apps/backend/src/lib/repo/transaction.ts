import { err, ok, type Result } from 'neverthrow';
import type { Kysely, Transaction } from 'kysely';

import { getCurrentLogger } from '../middleware/global-logger.ts';
import type { DB } from '../../db/generated/schema.generated.ts';

/** Kysely rolls back only on a thrown error, so an err Result is thrown inside it with this. */
class Rollback<E> {
  readonly error: E;

  constructor(error: E) {
    this.error = error;
  }
}

/** Only the type is logged: the whole error can hold row values. */
function errorTypeOf(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'type' in error ? error.type : undefined;
}

/**
 * Rolls back when `work` returns `err` or throws. Repos join the transaction when their factories
 * get `trx`, e.g. `createContentRepo(trx)`.
 */
export async function transaction<T, E>(
  db: Kysely<DB>,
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
      const { logger, logContext } = getCurrentLogger();
      logger.debug('Transaction rolled back, the work returned an err', {
        source: { file: 'transaction.ts' },
        context: { ...logContext, errorType: errorTypeOf(caught.error) },
      });
      return err(caught.error as E);
    }
    throw caught;
  }
}
