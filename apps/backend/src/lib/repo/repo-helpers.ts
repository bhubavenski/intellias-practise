import { err, ok, type Result } from 'neverthrow';
import { performance } from 'node:perf_hooks';
import { getCallSites } from 'node:util';
import { CONFIG } from '../../config.ts';
import { keysOf, type ReferenceKeysOf, type UniqueKeysOf } from '../../db/constraints.ts';
import type { TableName } from '../../db/database.ts';
import { getCurrentLogger } from '../middleware/global-logger.ts';
import { normalizeDbError, type NormalizedDbError } from './db-error.ts';
import { createEntityErrorMapper } from './entity-error-mapper.ts';
import type { DuplicateKey, InvalidRef } from './repo-error.ts';

/** NormalizedDbError types without a handler are thrown. */
type DbErrorHandlers<E> = {
  [K in NormalizedDbError['type']]?: (
    dbError: Extract<NormalizedDbError, { type: K }>
  ) => E;
};

type QueryOptions = {
  /** Defaults to the calling repo method's name. */
  debugLabel?: string;
};

type RunOptions<E> = QueryOptions & {
  handlers?: DbErrorHandlers<E>;
};

type ErrorIfKeys<K, E> = [K] extends [never] ? never : E;

type WriteError<U extends string, F extends string> =
  | ErrorIfKeys<U, DuplicateKey<U>>
  | ErrorIfKeys<F, InvalidRef<F>>;

/** Typed per NormalizedDbError type so that `R` is inferred from every handler, not just the first. */
type TypedHandlers<R> = {
  [K in keyof R & NormalizedDbError['type']]: (
    dbError: Extract<NormalizedDbError, { type: K }>
  ) => R[K];
};

/**
 * The helpers that run a repo's queries on `table`. `write` and `run` return the errors that the
 * repo method expects in a `Result` and throw any other failure, and `errors` builds the
 * `RepoError`s that a `run` handler returns.
 */
export function createRepoHelpers<Table extends TableName>(table: Table) {
  const errors = createEntityErrorMapper(table);
  const uniqueKeys = keysOf(table, 'unique');
  const referenceKeys = keysOf(table, 'foreign');

  return { errors, write, run };

  /**
   * Returns `DUPLICATE_KEY` / `INVALID_REF` only for the keys the table has, and throws any other
   * failure. `unique` / `references` narrow the keys the errors name.
   */
  function write<
    T,
    U extends UniqueKeysOf<Table> = UniqueKeysOf<Table>,
    F extends ReferenceKeysOf<Table> = ReferenceKeysOf<Table>,
  >(
    operation: () => Promise<T>,
    options: QueryOptions & {
      unique?: readonly U[];
      references?: readonly F[];
    } = {}
  ) {
    const {
      unique = uniqueKeys as readonly U[],
      references = referenceKeys as readonly F[],
      ...queryOptions
    } = options;

    const handlers: DbErrorHandlers<WriteError<U, F>> = {};
    if (unique.length > 0) {
      handlers.DUPLICATE_KEY = (e) => errors.toDuplicateKey(e.error, unique) as WriteError<U, F>;
    }
    if (references.length > 0) {
      handlers.FOREIGN_KEY_VIOLATION = (e) =>
        errors.toInvalidRef(e.error, references) as WriteError<U, F>;
    }

    return execute<T, WriteError<U, F>>(
      operation,
      { ...queryOptions, handlers },
      callerMethodName()
    );
  }

  /** Returns only the NormalizedDbError types in `handlers`, and throws any other failure. */
  function run<T, R extends Partial<Record<NormalizedDbError['type'], unknown>> = {}>(
    operation: () => Promise<T>,
    options: QueryOptions & { handlers?: TypedHandlers<R> } = {}
  ) {
    return execute<T, R[keyof R]>(
      operation,
      options as RunOptions<R[keyof R]>,
      callerMethodName()
    );
  }

  async function execute<T, E>(
    operation: () => Promise<T>,
    options: RunOptions<E>,
    callerName: string | undefined
  ): Promise<Result<T, E>> {
    const label = options.debugLabel ?? callerName;
    const started = performance.now();

    try {
      return ok(await operation());
    } catch (caught) {
      const dbError = normalizeDbError(caught);
      const handle = options.handlers?.[dbError.type] as
        | ((e: NormalizedDbError) => E)
        | undefined;

      if (handle) {
        return err(handle(dbError));
      }

      if (label === undefined) {
        const { logger, logContext } = getCurrentLogger();
        logger.warn(
          `A failed query on ${table} has no label, since the calling method ` +
            `couldn't be detected (e.g. an arrow function). Pass { debugLabel } to the helper.`,
          {
            source: { file: 'repo-helpers.ts' },
            context: { ...logContext, table },
          }
        );
      }

      throw new Error(`${table}.${label ?? 'unknown'} failed [${dbError.type}]`, {
        cause: dbError.error,
      });
    } finally {
      const ms = Math.round(performance.now() - started);
      if (ms > CONFIG.SLOW_QUERY_MS) {
        const { logger, logContext } = getCurrentLogger();
        logger.warn('Slow query', {
          source: { file: 'repo-helpers.ts' },
          context: {
            ...logContext,
            query: `${table}.${label ?? 'unknown'}`,
            ms,
            thresholdMs: CONFIG.SLOW_QUERY_MS,
          },
        });
      }
    }
  }
}

/** Call it from the helper before any `await`, or the stack no longer has the repo method. */
function callerMethodName(): string | undefined {
  return getCallSites(3)[2]?.functionName || undefined;
}
