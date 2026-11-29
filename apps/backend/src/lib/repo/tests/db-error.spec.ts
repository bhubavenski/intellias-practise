import { DatabaseError } from 'pg';
import { describe, expect, test, vi } from 'vitest';
import { logger } from '../../logger.ts';
import { normalizeDbError, toDbTableError } from '../db-error.ts';

function pgError(code: string, constraint?: string): DatabaseError {
  return Object.assign(new DatabaseError('test error', 0, 'error'), { code, constraint });
}

describe('normalizeDbError', () => {
  test.each([
    ['23505', 'DUPLICATE_KEY'],
    ['23503', 'FOREIGN_KEY_VIOLATION'],
    ['23001', 'FOREIGN_KEY_VIOLATION'],
    ['23502', 'NOT_NULL_VIOLATION'],
    ['40P01', 'DEADLOCK'],
    ['57014', 'TIMEOUT_ERROR'],
    ['42601', 'QUERY_ERROR'],
  ])('classifies PostgreSQL code %s as %s', (code, type) => {
    const error = pgError(code);

    expect(normalizeDbError(error)).toEqual({ type, error });
  });

  test.each(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT'])(
    'classifies a %s as CONNECTION_ERROR',
    (code) => {
      const error = Object.assign(new Error('connect failed'), { code });

      expect(normalizeDbError(error)).toEqual({
        type: 'CONNECTION_ERROR',
        error,
      });
    }
  );

  test.each([
    [
      'an error with another code',
      Object.assign(new Error('no file'), { code: 'ENOENT' }),
    ],
    ['an error without a code', new Error('boom')],
    ['a value that is not an error', 'boom'],
  ])('classifies %s as UNKNOWN_ERROR', (_, error) => {
    expect(normalizeDbError(error)).toEqual({ type: 'UNKNOWN_ERROR', error });
  });
});

describe('toDbTableError', () => {
  test("names the column of the table's violated foreign key", () => {
    const error = pgError('23503', 'user_follow_xref_followed_fkey');

    expect(
      toDbTableError({ type: 'FOREIGN_KEY_VIOLATION', error }, 'user_follow_xref')
    ).toEqual({ type: 'FOREIGN_KEY_VIOLATION', column: 'followedId', error });
  });

  test('joins the columns of a unique key on more than one column', () => {
    const error = pgError('23505', 'content_author_idempotency_key_key');

    expect(toDbTableError({ type: 'DUPLICATE_KEY', error }, 'content')).toEqual({
      type: 'DUPLICATE_KEY',
      column: 'authorId_idempotencyKey',
      error,
    });
  });

  test('gives STILL_REFERENCED, with the referencing table, for a foreign key that points to the table', () => {
    const error = pgError('23503', 'post_cover_image_fkey');

    expect(toDbTableError({ type: 'FOREIGN_KEY_VIOLATION', error }, 'image')).toEqual({
      type: 'STILL_REFERENCED',
      referencedBy: 'post',
      error,
    });
  });

  test("names the column of a table's foreign key to itself", () => {
    const error = pgError('23503', 'comment_parent_fkey');

    expect(toDbTableError({ type: 'FOREIGN_KEY_VIOLATION', error }, 'comment')).toEqual({
      type: 'FOREIGN_KEY_VIOLATION',
      column: 'parentCommentId',
      error,
    });
  });

  test("gives undefined for a key of another table that doesn't point to the table", () => {
    const error = pgError('23503', 'comment_content_fkey');

    expect(toDbTableError({ type: 'FOREIGN_KEY_VIOLATION', error }, 'user')).toBeUndefined();
  });

  test('gives undefined, and warns, for a constraint missing from the catalog', () => {
    const loggerWarn = vi.spyOn(logger, 'warn').mockImplementation(() => logger);
    const error = pgError('23505', 'user_nickname_key');

    expect(toDbTableError({ type: 'DUPLICATE_KEY', error }, 'user')).toBeUndefined();
    expect(loggerWarn).toHaveBeenCalledWith(
      'A constraint is missing from the catalog: run `pnpm run db:types`',
      expect.anything()
    );
  });

  test('passes on an error that is not a key violation', () => {
    const error = pgError('40P01');

    expect(toDbTableError({ type: 'DEADLOCK', error }, 'user')).toEqual({
      type: 'DEADLOCK',
      error,
    });
  });
});
