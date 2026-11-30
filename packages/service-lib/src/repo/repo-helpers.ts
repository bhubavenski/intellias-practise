import { err, ok, type Result } from 'neverthrow';
import { performance } from 'node:perf_hooks';
import { getCallSites } from 'node:util';
import { getCurrentLogger } from '../middleware/global-logger.ts';
import type { RepoTypes, TableOf } from './constraint.ts';
import {
  normalizeDbError,
  toDbTableError,
  type DbTableError,
  type NormalizedDbError,
} from './db-error.ts';

/**
 * The repo layer of a service whose database and constraint catalog `Types` describes. A query
 * that takes longer than `layerOptions.slowQueryMs` is logged as a warning.
 *
 * @example
 * const { createRepoHelpers } = createRepoLayer<BackendRepoTypes>(constraints, {
 *   slowQueryMs: 500,
 * });
 */
export function createRepoLayer<Types extends RepoTypes>(
  catalog: Types['catalog'],
  layerOptions: RepoLayerOptions
) {
  return { createRepoHelpers };

  /**
   * The helper that runs a repo's queries on `table`.
   *
   * @example
   * const { run } = createRepoHelpers('refresh_token');
   */
  function createRepoHelpers<Table extends TableOf<Types['db']>>(table: Table) {
    return { run };

    /**
     * Returns the errors that `errorHandlers` make, and throws any other failure. A handler gets
     * the error as a repo on `table` sees it ({@link DbTableError}), with the column of a violated
     * key, and returns `undefined` for a column that the repo method doesn't expect, which is then
     * thrown too.
     *
     * @example
     * // An empty `errorHandlers` throws every failure, whichever of the
     * // {@link NormalizedDbError} types it is:
     * // `Error('refresh_token.delete failed [CONNECTION_ERROR]')`, with the database's error as
     * // its `cause`. The result never holds an error.
     * run(() => db.deleteFrom('refresh_token').where('id', '=', id).execute(), {
     *   errorHandlers: {},
     * }); // Promise<Result<DeleteResult[], never>>
     *
     * @example
     * // A FOREIGN_KEY_VIOLATION on `userId` comes back as `err(USER_NOT_FOUND)`. Every other
     * // failure is thrown as above.
     * run(() => db.insertInto('refresh_token').values(token).execute(), {
     *   errorHandlers: {
     *     FOREIGN_KEY_VIOLATION: (violation) => {
     *       switch (violation.column) {
     *         case 'userId':
     *           return USER_NOT_FOUND;
     *       }
     *     },
     *   },
     * }); // Promise<Result<InsertResult[], UserNotFound>>
     */
    function run<T, R extends Partial<Record<DbTableError<Types, Table>['type'], unknown>> = {}>(
      operation: () => Promise<T>,
      options: QueryOptions & { errorHandlers: TypedErrorHandlers<Types, Table, R> }
    ) {
      return execute<T, Exclude<R[keyof R], undefined>>(
        operation,
        options as RunOptions<Exclude<R[keyof R], undefined>>,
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
        const normalized = normalizeDbError(caught);
        const dbError = toDbTableError<Types, Table>(normalized, table, catalog);

        if (dbError !== undefined) {
          const handle = options.errorHandlers[dbError.type] as
            | ((e: DbTableError<Types, Table>) => E | undefined)
            | undefined;
          const handled = handle?.(dbError);
          if (handled !== undefined) return err(handled);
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

        throw new Error(
          `${table}.${label ?? 'unknown'} failed [${failureOf(normalized, dbError)}]`,
          { cause: normalized.error }
        );
      } finally {
        const ms = Math.round(performance.now() - started);
        if (ms > layerOptions.slowQueryMs) {
          const { logger, logContext } = getCurrentLogger();
          logger.warn('Slow query', {
            source: { file: 'repo-helpers.ts' },
            context: {
              ...logContext,
              query: `${table}.${label ?? 'unknown'}`,
              ms,
              thresholdMs: layerOptions.slowQueryMs,
            },
          });
        }
      }
    }
  }
}

/**
 * The name of the repo method that called the helper. Call it from the helper before any `await`,
 * or the stack no longer has the repo method.
 *
 * @example
 * // refreshTokenRepo.delete(id) → run(…) → callerMethodName()
 * callerMethodName(); // 'delete'
 *
 * @example
 * // A query in a callback without a name: ids.map((id) => run(…)) → callerMethodName()
 * callerMethodName(); // undefined
 */
function callerMethodName(): string | undefined {
  return getCallSites(3)[2]?.functionName || undefined;
}

/**
 * The error's type, and the column or table it's about.
 *
 * @example
 * failureOf(normalized, { type: 'FOREIGN_KEY_VIOLATION', column: 'bookId', error });
 * // 'FOREIGN_KEY_VIOLATION on bookId'
 *
 * @example
 * failureOf(normalized, { type: 'STILL_REFERENCED', referencedBy: 'content', error });
 * // 'STILL_REFERENCED by content'
 *
 * @example
 * // A violated key that the constraint catalog doesn't place on or point to the table.
 * failureOf({ type: 'DUPLICATE_KEY', error }, undefined); // 'DUPLICATE_KEY'
 */
function failureOf<Types extends RepoTypes, Table extends TableOf<Types['db']>>(
  normalized: NormalizedDbError,
  dbError: DbTableError<Types, Table> | undefined
): string {
  if (dbError === undefined) return normalized.type;
  if ('column' in dbError) return `${dbError.type} on ${dbError.column}`;
  if ('referencedBy' in dbError) return `${dbError.type} by ${dbError.referencedBy}`;
  return dbError.type;
}

/**
 * The handlers a repo on `Table` can give `run`. A repo lists them per operation, in a function
 * such as `mapCreateErrors()` that returns them with `satisfies DbErrorHandlers<'user'>`: that
 * types each handler's error, and keeps what the handlers return as the operation's errors.
 */
export type DbErrorHandlers<Types extends RepoTypes, Table extends TableOf<Types['db']>> = {
  [K in DbTableError<Types, Table>['type']]?: (
    dbError: Extract<DbTableError<Types, Table>, { type: K }>
  ) => unknown;
};

export type RepoLayerOptions = { slowQueryMs: number };

type QueryOptions = {
  /** Defaults to the calling repo method's name. */
  debugLabel?: string;
};

/** What `execute` needs of the error handlers; `run` gives them their exact types. */
type RunOptions<E> = QueryOptions & {
  errorHandlers: Partial<Record<string, (dbError: never) => E | undefined>>;
};

/**
 * Typed per error type so that `R` is inferred from every handler, not just the first. A handler
 * for an error that the table can't have, such as DUPLICATE_KEY on a table without unique keys,
 * doesn't compile.
 */
type TypedErrorHandlers<Types extends RepoTypes, Table extends TableOf<Types['db']>, R> = {
  [K in keyof R]: K extends DbTableError<Types, Table>['type']
    ? (dbError: Extract<DbTableError<Types, Table>, { type: K }>) => R[K] | undefined
    : never;
};
