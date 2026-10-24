import type { Kysely } from 'kysely';
import { err, ok, type Result } from 'neverthrow';
import { performance } from 'node:perf_hooks';
import { getCallSites } from 'node:util';
import { CONFIG } from '../../config.js';
import {
  keysOf,
  type ReferenceKeysOf,
  type UniqueKeysOf,
} from '../../db/constraints.js';
import type { TableName } from '../../db/database.js';
import { db } from '../../db/db.js';
import type { DB } from '../../db/generated/schema.generated.ts';
import { getCurrentLogger } from '../middleware/global-logger.ts';
import { normalizeDbError, type NormalizedDbError } from './db-error.js';
import { EntityErrorMapper } from './entity-error-mapper.js';
import type { DuplicateKey, InUse, InvalidRef } from './repo-error.js';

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

export abstract class BaseRepo<Table extends TableName> {
  protected readonly errors: EntityErrorMapper<Table>;

  constructor(protected readonly table: Table) {
    this.errors = new EntityErrorMapper(table);
    this.uniqueKeys = keysOf(table, 'unique');
    this.referenceKeys = keysOf(table, 'foreign');
  }

  private readonly uniqueKeys: readonly UniqueKeysOf<Table>[];

  private readonly referenceKeys: readonly ReferenceKeysOf<Table>[];

  private executor: Kysely<DB> | undefined;

  protected get db(): Kysely<DB> {
    return this.executor ?? db;
  }

  /** Returns a copy whose queries run through `executor`, e.g. a transaction; this repo is unchanged. */
  withDb(executor: Kysely<DB>): this {
    const bound = Object.create(this) as this;
    bound.executor = executor;
    return bound;
  }

  /** Always `ok`: every failure of a SELECT is thrown. */
  protected read<T>(operation: () => Promise<T>, options: QueryOptions = {}) {
    return this.execute<T, never>(operation, options, callerMethodName());
  }

  /**
   * Returns `DUPLICATE_KEY` / `INVALID_REF` only for the keys the table has, and throws any other
   * failure. `unique` / `references` narrow the keys the errors name.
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

    const handlers: DbErrorHandlers<WriteError<U, F>> = {};
    if (unique.length > 0) {
      handlers.DUPLICATE_KEY = (e) =>
        this.errors.toDuplicateKey(e.error, unique) as WriteError<U, F>;
    }
    if (references.length > 0) {
      handlers.FOREIGN_KEY_VIOLATION = (e) =>
        this.errors.toInvalidRef(e.error, references) as WriteError<U, F>;
    }

    return this.execute<T, WriteError<U, F>>(
      operation,
      { ...queryOptions, handlers },
      callerMethodName()
    );
  }

  /** Returns `IN_USE` when another row still references the row, and throws any other failure. */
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

  /** Returns only the NormalizedDbError types in `handlers`, and throws any other failure. */
  protected run<
    T,
    R extends Partial<Record<NormalizedDbError['type'], unknown>> = {},
  >(
    operation: () => Promise<T>,
    options: QueryOptions & { handlers?: TypedHandlers<R> } = {}
  ) {
    return this.execute<T, R[keyof R]>(
      operation,
      options as RunOptions<R[keyof R]>,
      callerMethodName()
    );
  }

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
          `A failed query on ${this.table} has no label, since the calling method ` +
            `couldn't be detected (e.g. an arrow function property). Pass { debugLabel } to the helper.`,
          {
            source: { file: 'base-repo.ts' },
            context: { ...logContext, table: this.table },
          }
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
        const { logger, logContext } = getCurrentLogger();
        logger.warn('Slow query', {
          source: { file: 'base-repo.ts' },
          context: {
            ...logContext,
            query: `${this.table}.${label ?? 'unknown'}`,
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
