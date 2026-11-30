import { DatabaseError } from 'pg';
import { getCurrentLogger } from '../middleware/global-logger.ts';
import type {
  ReferenceKeysOf,
  ReferencingTablesOf,
  RepoTypes,
  TableOf,
  UniqueKeysOf,
} from './constraint.ts';

const CONNECTION_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
]);

export function normalizeDbError(error: unknown): NormalizedDbError {
  if (error instanceof DatabaseError) {
    const pgError = error;

    switch (pgError.code) {
      case '23505':
        return { type: 'DUPLICATE_KEY', error: pgError };
      case '23503':
      // restrict_violation: a delete that a foreign key with ON DELETE RESTRICT stops.
      case '23001':
        return { type: 'FOREIGN_KEY_VIOLATION', error: pgError };
      case '23502':
        return { type: 'NOT_NULL_VIOLATION', error: pgError };
      case '40P01':
        return { type: 'DEADLOCK', error: pgError };
      case '57014':
        return { type: 'TIMEOUT_ERROR', error: pgError };
      default:
        return { type: 'QUERY_ERROR', error: pgError };
    }
  }

  if (isConnectionError(error)) {
    return { type: 'CONNECTION_ERROR', error };
  }

  return { type: 'UNKNOWN_ERROR', error };
}

/**
 * The error as a repo on `table` sees it. A violated key of `table` names its column, a foreign key
 * of another table that points to `table` is STILL_REFERENCED, and a foreign key of `table` to
 * itself counts as the first. `undefined` for a key that `catalog` doesn't place on or point to
 * `table`: the repo can't tell what it means, so it's thrown.
 */
export function toDbTableError<Types extends RepoTypes, T extends TableOf<Types['db']>>(
  dbError: NormalizedDbError,
  table: T,
  catalog: Types['catalog']
): DbTableError<Types, T> | undefined {
  if (dbError.type !== 'DUPLICATE_KEY' && dbError.type !== 'FOREIGN_KEY_VIOLATION') return dbError;

  const constraint = findConstraint(catalog, dbError.error.constraint);
  if (constraint === undefined) {
    const { logger, logContext } = getCurrentLogger();
    logger.warn('A constraint is missing from the catalog: run `pnpm run db:types`', {
      source: { file: 'db-error.ts' },
      context: { ...logContext, table, constraint: dbError.error.constraint },
    });
    return undefined;
  }

  if (constraint.table === table) {
    const column = constraint.columns.join('_');
    return { type: dbError.type, column, error: dbError.error } as DbTableError<Types, T>;
  }
  if (dbError.type === 'FOREIGN_KEY_VIOLATION' && constraint.references === table) {
    const referencedBy = constraint.table;
    const stillReferenced = { type: 'STILL_REFERENCED', referencedBy, error: dbError.error };
    return stillReferenced as DbTableError<Types, T>;
  }
  return undefined;
}

/**
 * The constraint or the unique index that a driver error names in `constraint`, which the catalog
 * is keyed by.
 */
function findConstraint(catalog: RepoTypes['catalog'], name: string | undefined) {
  return name !== undefined && Object.hasOwn(catalog, name) ? catalog[name] : undefined;
}

/** A Node network error: pg couldn't reach the server or lost the connection, so there's no PostgreSQL code. */
function isConnectionError(error: unknown): error is NodeJS.ErrnoException {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    CONNECTION_ERROR_CODES.has(error.code)
  );
}

export type NormalizedDbError =
  | { type: 'CONNECTION_ERROR'; error: NodeJS.ErrnoException }
  | { type: 'TIMEOUT_ERROR'; error: DatabaseError }
  | { type: 'DEADLOCK'; error: DatabaseError }
  | { type: 'DUPLICATE_KEY'; error: DatabaseError }
  | { type: 'NOT_NULL_VIOLATION'; error: DatabaseError }
  | { type: 'FOREIGN_KEY_VIOLATION'; error: DatabaseError }
  | { type: 'QUERY_ERROR'; error: DatabaseError }
  | { type: 'UNKNOWN_ERROR'; error: unknown };

export type DbTableError<Types extends RepoTypes, T extends TableOf<Types['db']>> =
  | Exclude<NormalizedDbError, { type: 'DUPLICATE_KEY' | 'FOREIGN_KEY_VIOLATION' }>
  | IfKeys<
      UniqueKeysOf<Types, T>,
      { type: 'DUPLICATE_KEY'; column: UniqueKeysOf<Types, T>; error: DatabaseError }
    >
  | IfKeys<
      ReferenceKeysOf<Types, T>,
      { type: 'FOREIGN_KEY_VIOLATION'; column: ReferenceKeysOf<Types, T>; error: DatabaseError }
    >
  | IfKeys<
      ReferencingTablesOf<Types, T>,
      {
        type: 'STILL_REFERENCED';
        referencedBy: ReferencingTablesOf<Types, T>;
        error: DatabaseError;
      }
    >;

/** `never` when `K` is, so that a table without such keys has no such error. */
type IfKeys<K, E> = [K] extends [never] ? never : E;
