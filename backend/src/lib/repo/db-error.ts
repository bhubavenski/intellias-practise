import { DatabaseError } from 'pg';

/** A driver error, classified by its PostgreSQL code. */
export type DbError =
  | { type: 'CONNECTION_ERROR'; error: NodeJS.ErrnoException }
  | { type: 'TIMEOUT_ERROR'; error: DatabaseError }
  | { type: 'DEADLOCK'; error: DatabaseError }
  | { type: 'DUPLICATE_KEY'; error: DatabaseError }
  | { type: 'NOT_NULL_VIOLATION'; error: DatabaseError }
  | { type: 'FOREIGN_KEY_VIOLATION'; error: DatabaseError }
  | { type: 'QUERY_ERROR'; error: DatabaseError }
  | { type: 'UNKNOWN_ERROR'; error: unknown };

const CONNECTION_ERROR_CODES = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT']);

/**
 * Use to classify an error a query threw.
 * @param error what the query threw
 * @returns its `DbError` type, with the original error
 */
export function toDbError(error: unknown): DbError {
  if (error instanceof DatabaseError) {
    const pgError = error;

    switch (pgError.code) {
      case '23505':
        return { type: 'DUPLICATE_KEY', error: pgError };
      case '23503':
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

/** A Node network error: pg couldn't reach the server or lost the connection, so there's no PostgreSQL code. */
function isConnectionError(error: unknown): error is NodeJS.ErrnoException {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    CONNECTION_ERROR_CODES.has(error.code)
  );
}
