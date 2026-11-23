import { performance } from 'node:perf_hooks';
import { DatabaseError } from 'pg';
import { describe, expect, test, vi } from 'vitest';
import { logger } from '../../logger.ts';
import { createRepoHelpers } from '../repo-helpers.ts';

function pgError(code: string, constraint?: string): DatabaseError {
  return Object.assign(new DatabaseError('test error', 0, 'error'), { code, constraint });
}

function createTestRepo() {
  const { errors, run, write } = createRepoHelpers('user');

  return {
    findSomething<T>(operation: () => Promise<T>) {
      return run(operation);
    },

    findLabeled<T>(operation: () => Promise<T>) {
      return run(operation, { debugLabel: 'byLabel' });
    },

    findThroughHelper<T>(operation: () => Promise<T>) {
      return readThroughHelper(operation);
    },

    save<T>(operation: () => Promise<T>) {
      return write(operation);
    },

    saveWithoutReferences<T>(operation: () => Promise<T>) {
      return write(operation, { references: [] });
    },

    delete<T>(operation: () => Promise<T>) {
      return run(operation, {
        handlers: { FOREIGN_KEY_VIOLATION: (e) => errors.toInUse(e.error) },
      });
    },

    saveWithHandlers<T>(operation: () => Promise<T>) {
      return run(operation, {
        handlers: { NOT_NULL_VIOLATION: () => ({ type: 'MISSING_FIELD' as const }) },
      });
    },
  };

  function readThroughHelper<T>(operation: () => Promise<T>) {
    return run(operation);
  }
}

const testRepo = createTestRepo();

describe('run without handlers', () => {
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

  test('labels the failure with debugLabel when it is given', async () => {
    await expect(testRepo.findLabeled(() => Promise.reject(pgError('42601')))).rejects.toThrow(
      'user.byLabel failed'
    );
  });
});

describe('write', () => {
  test('returns DUPLICATE_KEY for a violated unique key', async () => {
    const error = pgError('23505', 'user_name_key');

    const result = await testRepo.save(() => Promise.reject(error));

    expect(result.isErr() && result.error).toEqual({
      type: 'DUPLICATE_KEY',
      entity: 'user',
      key: 'name',
      cause: error,
    });
  });

  test('returns INVALID_REF for a violated foreign key', async () => {
    const error = pgError('23503', 'user_avatar_image_fkey');

    const result = await testRepo.save(() => Promise.reject(error));

    expect(result.isErr() && result.error).toEqual({
      type: 'INVALID_REF',
      entity: 'user',
      key: 'avatarImageId',
      cause: error,
    });
  });

  test('throws a foreign key violation when the write is given no references', async () => {
    const saving = testRepo.saveWithoutReferences(() =>
      Promise.reject(pgError('23503', 'user_avatar_image_fkey'))
    );

    await expect(saving).rejects.toThrow('[FOREIGN_KEY_VIOLATION]');
  });

  test('throws any other failure', async () => {
    await expect(testRepo.save(() => Promise.reject(pgError('23502')))).rejects.toThrow(
      '[NOT_NULL_VIOLATION]'
    );
  });
});

describe('run', () => {
  test('returns IN_USE from a foreign key handler built with toInUse', async () => {
    vi.spyOn(logger, 'warn').mockImplementation(() => logger);

    const result = await testRepo.delete(() => Promise.reject(pgError('23503', 'post_author_fkey')));

    expect(result.isErr() && result.error).toMatchObject({ type: 'IN_USE', entity: 'user' });
  });

  test('returns the errors its handlers map', async () => {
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

  test('stays quiet for a fast query', async () => {
    const loggerWarn = vi.spyOn(logger, 'warn').mockImplementation(() => logger);
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(1);

    await testRepo.findSomething(async () => 42);

    expect(loggerWarn).not.toHaveBeenCalled();
  });
});
