import { err, ok, type Result } from 'neverthrow';
import { performance } from 'node:perf_hooks';
import { getCallSites } from 'node:util';
import type { Kysely } from 'kysely';
import { CONFIG } from '../../config.js';
import { keysOf, type ReferenceKeysOf, type UniqueKeysOf } from '../../db/constraints.js';
import type { TableName } from '../../db/database.js';
import { db } from '../../db/db.js';
import { logger } from '../logger.js';
import { toDbError, type DbError } from './db-error.js';
import { EntityErrorMapper } from './entity-error-mapper.js';
import type { DuplicateKey, InUse, InvalidRef } from './repo-error.js';
import type { DB } from '../../db/schema.generated.ts';

/** Maps DbError types to the errors returned in the Result; other types are thrown. */
type DbErrorHandlers<E> = {
  [K in DbError['type']]?: (dbError: Extract<DbError, { type: K }>) => E;
};

type QueryOptions = {
  /** Names the query in thrown errors. Defaults to the calling repo method's name. */
  debugLabel?: string;
};

type RunOptions<E> = QueryOptions & {
  handlers?: DbErrorHandlers<E>;
};

/** `E` when the table has keys `K`, otherwise `never`. */
type ErrorIfKeys<K, E> = [K] extends [never] ? never : E;

/** The errors `write` returns for unique keys `U` and foreign keys `F`. */
type WriteError<U extends string, F extends string> = ErrorIfKeys<U, DuplicateKey<U>> | ErrorIfKeys<F, InvalidRef<F>>;

/** `run` handlers, typed per DbError type so that `R` is inferred from all of them. */
type TypedHandlers<R> = {
  [K in keyof R & DbError['type']]: (
    dbError: Extract<DbError, { type: K }>
  ) => R[K];
};

/** Base class of a table's repo: runs its queries and returns the expected errors as Results. */
export abstract class BaseRepo<Table extends TableName> {
  /** Builds this table's RepoErrors, for `run` handlers. */
  protected readonly errors: EntityErrorMapper<Table>;

  /** @param table the table this repo reads and writes */
  constructor(protected readonly table: Table) {
    this.errors = new EntityErrorMapper(table);
    this.uniqueKeys = keysOf(table, 'unique');
    this.referenceKeys = keysOf(table, 'foreign');
  }

  /** The table's unique keys, from the constraint catalog. */
  private readonly uniqueKeys: readonly UniqueKeysOf<Table>[];

  /** The table's foreign key columns, from the constraint catalog. */
  private readonly referenceKeys: readonly ReferenceKeysOf<Table>[];

  /** The transaction set by `withDb`. */
  private executor: Kysely<DB> | undefined;

  /** The query builder for the helpers' queries: the transaction after `withDb`. */
  protected get db(): Kysely<DB> {
    return this.executor ?? db;
  }

  /**
   * Use inside `transaction()` to run this repo's queries in the transaction.
   * @param executor the transaction
   * @returns a copy of this repo bound to `executor`
   */
  withDb(executor: Kysely<DB>): this {
    const bound = Object.create(this) as this;
    bound.executor = executor;
    return bound;
  }

  /**
   * Use for SELECT queries.
   * @param operation the query
   * @param options `debugLabel`
   * @returns always `ok`; failures are thrown
   */
  protected read<T>(operation: () => Promise<T>, options: QueryOptions = {}) {
    return this.execute<T, never>(operation, options, callerMethodName());
  }

  /**
   * Use for INSERT and UPDATE queries.
   * @param operation the query
   * @param options `unique` / `references` to narrow the keys the errors name, and `debugLabel`
   * @returns `DUPLICATE_KEY` / `INVALID_REF` as `err`; other failures are thrown
   */
  protected write<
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
      unique = this.uniqueKeys as readonly U[],
      references = this.referenceKeys as readonly F[],
      ...queryOptions
    } = options;
    return this.execute<T, WriteError<U, F>>(
      operation,
      {
        ...queryOptions,
        handlers: {
          ...(unique.length === 0
            ? {}
            : {
                DUPLICATE_KEY: (e) =>
                  this.errors.toDuplicateKey(e.error, unique) as WriteError<U, F>,
              }),
          ...(references.length === 0
            ? {}
            : {
                FOREIGN_KEY_VIOLATION: (e) =>
                  this.errors.toInvalidRef(e.error, references) as WriteError<U, F>,
              }),
        },
      },
      callerMethodName()
    );
  }

  /**
   * Use for DELETE queries.
   * @param operation the query
   * @param options `debugLabel`
   * @returns `IN_USE` as `err` when another row still references the row; other failures are thrown
   */
  protected remove<T>(operation: () => Promise<T>, options: QueryOptions = {}) {
    return this.execute<T, InUse>(
      operation,
      {
        ...options,
        handlers: {
          FOREIGN_KEY_VIOLATION: (e) => this.errors.toInUse(e.error),
        },
      },
      callerMethodName()
    );
  }

  /**
   * Use when a query's expected errors don't fit `read`, `write` or `remove`.
   * @param operation the query
   * @param options `handlers` for the DbError types to return, and `debugLabel`
   * @returns the handlers' errors as `err`; other failures are thrown
   */
  protected run<T, R extends Partial<Record<DbError['type'], unknown>> = {}>(
    operation: () => Promise<T>,
    options: QueryOptions & { handlers?: TypedHandlers<R> } = {}
  ) {
    return this.execute<T, R[keyof R]>(
      operation,
      options as RunOptions<R[keyof R]>,
      callerMethodName()
    );
  }

  /**
   * Runs a helper's query: handled failures become `err`, the rest are thrown; logs slow queries.
   * @param callerName the calling repo method, the default `debugLabel`
   */
  private async execute<T, E>(
    operation: () => Promise<T>,
    options: RunOptions<E>,
    callerName: string | undefined
  ): Promise<Result<T, E>> {
    const label = options.debugLabel ?? callerName;
    const started = performance.now();

    try {
      return ok(await operation());
    } catch (caught) {
      const dbError = toDbError(caught);
      const handle = options.handlers?.[dbError.type] as
        | ((e: DbError) => E)
        | undefined;

      if (handle) {
        return err(handle(dbError));
      }

      if (label === undefined) {
        logger.warn(
          `[repo] ${this.table}: a failed query has no label, since the calling method ` +
            `couldn't be detected (e.g. an arrow function property). Pass { debugLabel } to the helper.`
        );
      }

      throw new Error(
        `${this.table}.${label ?? 'unknown'} failed [${dbError.type}]`,
        {
          cause: dbError.error,
        }
      );
    } finally {
      const ms = Math.round(performance.now() - started);
      if (ms > CONFIG.SLOW_QUERY_MS) {
        logger.warn(`[repo] slow query`, {
          query: `${this.table}.${label ?? 'unknown'}`,
          ms,
          thresholdMs: CONFIG.SLOW_QUERY_MS,
        });
      }
    }
  }
}

/**
 * The repo method that called a helper. Call it from the helper before any `await`.
 * @returns undefined when the method has no name, e.g. an arrow function
 */
function callerMethodName(): string | undefined {
  return getCallSites(3)[2]?.functionName || undefined;
}
