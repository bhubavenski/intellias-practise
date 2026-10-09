import { DatabaseError } from 'pg';
import { describe, expect, test } from 'vitest';
import { toDbError } from '../db-error.js';

/**
 * Use to build a PostgreSQL error with a code.
 * @param code the SQLSTATE code, e.g. '23505'
 */
function pgError(code: string): DatabaseError {
  return Object.assign(new DatabaseError('test error', 0, 'error'), { code });
}

describe('toDbError', () => {
  test.each([
    ['23505', 'DUPLICATE_KEY'],
    ['23503', 'FOREIGN_KEY_VIOLATION'],
    ['23502', 'NOT_NULL_VIOLATION'],
    ['40P01', 'DEADLOCK'],
    ['57014', 'TIMEOUT_ERROR'],
    ['42601', 'QUERY_ERROR'],
  ])('classifies PostgreSQL code %s as %s', (code, type) => {
    const error = pgError(code);

    expect(toDbError(error)).toEqual({ type, error });
  });

  test.each(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT'])(
    'classifies a %s as CONNECTION_ERROR',
    (code) => {
      const error = Object.assign(new Error('connect failed'), { code });

      expect(toDbError(error)).toEqual({ type: 'CONNECTION_ERROR', error });
    }
  );

  test.each([
    ['an error with another code', Object.assign(new Error('no file'), { code: 'ENOENT' })],
    ['an error without a code', new Error('boom')],
    ['a value that is not an error', 'boom'],
  ])('classifies %s as UNKNOWN_ERROR', (_, error) => {
    expect(toDbError(error)).toEqual({ type: 'UNKNOWN_ERROR', error });
  });
});
