import { logger } from '@library-community/service-lib';
import { performance } from 'node:perf_hooks';
import { DatabaseError } from 'pg';
import { describe, expect, expectTypeOf, test, vi } from 'vitest';
import { createRepoHelpers } from '../index.ts';

function pgError(code: string, constraint?: string): DatabaseError {
  return Object.assign(new DatabaseError('test error', 0, 'error'), { code, constraint });
}

function createTestRepo() {
  const { run } = createRepoHelpers('user');

  return {
    findSomething<T>(operation: () => Promise<T>) {
      return run(operation, { errorHandlers: {} });
    },

    findLabeled<T>(operation: () => Promise<T>) {
      return run(operation, { debugLabel: 'byLabel', errorHandlers: {} });
    },

    findThroughHelper<T>(operation: () => Promise<T>) {
      return readThroughHelper(operation);
    },

    save<T>(operation: () => Promise<T>) {
      return run(operation, {
        errorHandlers: {
          DUPLICATE_KEY: (violation) => ({ type: 'TAKEN' as const, column: violation.column }),
          FOREIGN_KEY_VIOLATION: (violation) =>
            violation.column === 'avatarImageId' ? { type: 'NO_AVATAR' as const } : undefined,
        },
      });
    },

    delete<T>(operation: () => Promise<T>) {
      return run(operation, {
        errorHandlers: {
          STILL_REFERENCED: (violation) => ({
            type: 'IN_USE' as const,
            by: violation.referencedBy,
          }),
        },
      });
    },

    saveWithHandlers<T>(operation: () => Promise<T>) {
      return run(operation, {
        errorHandlers: { NOT_NULL_VIOLATION: () => ({ type: 'MISSING_FIELD' as const }) },
      });
    },
  };

  function readThroughHelper<T>(operation: () => Promise<T>) {
    return run(operation, { errorHandlers: {} });
  }
}

const testRepo = createTestRepo();

describe('run without errorHandlers', () => {
  test("doesn't compile", () => {
    const { run } = createRepoHelpers('user');

    // @ts-expect-error errorHandlers is required, even as an empty object
    expectTypeOf(run).toBeCallableWith(async () => 42);
  });
});

describe('run with empty errorHandlers', () => {
  test("returns the query's value as ok", async () => {
    const result = await testRepo.findSomething(async () => 42);

    expect(result.isOk() && result.value).toBe(42);
  });

  test('throws a failure, labeled with the calling repo method', async () => {
    const error = pgError('42601');

    const reading = testRepo.findSomething(() => Promise.reject(error));

    await expect(reading).rejects.toThrow('user.findSomething failed [QUERY_ERROR]');
    await expect(reading).rejects.toMatchObject({ cause: error });
  });

  test('labels the failure with the inner function of the factory that called it', async () => {
    const reading = testRepo.findThroughHelper(() => Promise.reject(pgError('42601')));

    await expect(reading).rejects.toThrow('user.readThroughHelper failed [QUERY_ERROR]');
  });

  test("labels a failure unknown, and warns, when the caller can't be named, as an arrow function", async () => {
    const loggerWarn = vi.spyOn(logger, 'warn').mockImplementation(() => logger);
    const { run } = createRepoHelpers('user');
    const [readAnonymously] = [
      () => run(() => Promise.reject(pgError('42601')), { errorHandlers: {} }),
    ];

    await expect(readAnonymously()).rejects.toThrow('user.unknown failed [QUERY_ERROR]');
    expect(loggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('A failed query on user has no label'),
      expect.anything()
    );
  });

  test('labels the failure with debugLabel when it is given', async () => {
    await expect(testRepo.findLabeled(() => Promise.reject(pgError('42601')))).rejects.toThrow(
      'user.byLabel failed'
    );
  });
});

describe('run with errorHandlers', () => {
  test('gives a DUPLICATE_KEY handler the column of the violated unique key', async () => {
    const result = await testRepo.save(() => Promise.reject(pgError('23505', 'user_name_key')));

    expect(result.isErr() && result.error).toEqual({ type: 'TAKEN', column: 'name' });
  });

  test('gives a FOREIGN_KEY_VIOLATION handler the column of the violated foreign key', async () => {
    const result = await testRepo.save(() =>
      Promise.reject(pgError('23503', 'user_avatar_image_fkey'))
    );

    expect(result.isErr() && result.error).toEqual({ type: 'NO_AVATAR' });
  });

  test('gives a STILL_REFERENCED handler the table whose row still points to the deleted one', async () => {
    const result = await testRepo.delete(() =>
      Promise.reject(pgError('23503', 'content_author_fkey'))
    );

    expect(result.isErr() && result.error).toEqual({ type: 'IN_USE', by: 'content' });
  });

  test('throws a violation whose handler returns undefined for its column, naming the column', async () => {
    const saving = testRepo.save(() => Promise.reject(pgError('23503', 'user_cover_image_fkey')));

    await expect(saving).rejects.toThrow(
      'user.save failed [FOREIGN_KEY_VIOLATION on coverImageId]'
    );
  });

  test('throws a violation of a constraint missing from the catalog', async () => {
    vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    const saving = testRepo.save(() => Promise.reject(pgError('23505', 'user_nickname_key')));

    await expect(saving).rejects.toThrow('user.save failed [DUPLICATE_KEY]');
  });

  test('throws a STILL_REFERENCED that has no handler, naming the table that points to the row', async () => {
    const reading = testRepo.findSomething(() =>
      Promise.reject(pgError('23503', 'content_author_fkey'))
    );

    await expect(reading).rejects.toThrow(
      'user.findSomething failed [STILL_REFERENCED by content]'
    );
  });

  test("throws a violation of another table's key that doesn't point to the table", async () => {
    const saving = testRepo.save(() => Promise.reject(pgError('23503', 'comment_content_fkey')));

    await expect(saving).rejects.toThrow('user.save failed [FOREIGN_KEY_VIOLATION]');
  });

  test('returns the errors its error handlers map', async () => {
    const result = await testRepo.saveWithHandlers(() => Promise.reject(pgError('23502')));

    expect(result.isErr() && result.error).toEqual({ type: 'MISSING_FIELD' });
  });

  test('throws the failures it has no handler for', async () => {
    await expect(testRepo.saveWithHandlers(() => Promise.reject(pgError('23505')))).rejects.toThrow(
      '[DUPLICATE_KEY]'
    );
  });
});

describe('slow queries', () => {
  test('warns about a query slower than SLOW_QUERY_MS', async () => {
    const loggerWarn = vi.spyOn(logger, 'warn').mockImplementation(() => logger);
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(60_000);

    await testRepo.findSomething(async () => 42);

    expect(loggerWarn).toHaveBeenCalledWith(
      'Slow query',
      expect.objectContaining({
        context: expect.objectContaining({ query: 'user.findSomething', ms: 60_000 }),
      })
    );
  });

  test("names a slow query unknown when the caller can't be named, as an arrow function", async () => {
    const loggerWarn = vi.spyOn(logger, 'warn').mockImplementation(() => logger);
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(60_000);
    const { run } = createRepoHelpers('user');
    const [readAnonymously] = [() => run(async () => 42, { errorHandlers: {} })];

    await readAnonymously();

    expect(loggerWarn).toHaveBeenCalledWith(
      'Slow query',
      expect.objectContaining({ context: expect.objectContaining({ query: 'user.unknown' }) })
    );
  });

  test('stays quiet for a fast query', async () => {
    const loggerWarn = vi.spyOn(logger, 'warn').mockImplementation(() => logger);
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(1);

    await testRepo.findSomething(async () => 42);

    expect(loggerWarn).not.toHaveBeenCalled();
  });
});
