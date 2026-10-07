import type { Kysely } from 'kysely';
import { performance } from 'node:perf_hooks';
import { DatabaseError } from 'pg';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { DB } from '../../../db/schema.generated.js';
import { BaseRepo } from '../base-repo.js';

/**
 * Use to build the driver error a failed query throws.
 * @param code the SQLSTATE code, e.g. '23505'
 * @param constraint the violated constraint's name
 */
function pgError(code: string, constraint?: string): DatabaseError {
  return Object.assign(new DatabaseError('test error', 0, 'error'), { code, constraint });
}

/** A repo of `user` that runs any operation through each helper. */
class TestRepo extends BaseRepo<'user'> {
  constructor() {
    super('user');
  }

  get queryBuilder() {
    return this.db;
  }

  findSomething<T>(operation: () => Promise<T>) {
    return this.read(operation);
  }

  findLabeled<T>(operation: () => Promise<T>) {
    return this.read(operation, { debugLabel: 'byLabel' });
  }

  save<T>(operation: () => Promise<T>) {
    return this.write(operation);
  }

  delete<T>(operation: () => Promise<T>) {
    return this.remove(operation);
  }

  saveWithHandlers<T>(operation: () => Promise<T>) {
    return this.run(operation, {
      handlers: { NOT_NULL_VIOLATION: () => ({ type: 'MISSING_FIELD' as const }) },
    });
  }
}

const repo = new TestRepo();

afterEach(() => {
  vi.restoreAllMocks();
});

describe('read', () => {
  test("returns the query's value as ok", async () => {
    const result = await repo.findSomething(async () => 42);

    expect(result.isOk() && result.value).toBe(42);
  });

  test('throws a failure, labeled with the calling repo method', async () => {
    const error = pgError('42601');

    const reading = repo.findSomething(() => Promise.reject(error));

    await expect(reading).rejects.toThrow('user.findSomething failed [QUERY_ERROR]');
    await expect(reading).rejects.toMatchObject({ cause: error });
  });

  test('labels the failure with debugLabel when it is given', async () => {
    await expect(repo.findLabeled(() => Promise.reject(pgError('42601')))).rejects.toThrow(
      'user.byLabel failed'
    );
  });
});

describe('write', () => {
  test('returns DUPLICATE_KEY for a violated unique key', async () => {
    const error = pgError('23505', 'user_name_key');

    const result = await repo.save(() => Promise.reject(error));

    expect(result.isErr() && result.error).toEqual({
      type: 'DUPLICATE_KEY',
      entity: 'user',
      key: 'name',
      cause: error,
    });
  });

  test('throws a foreign key violation, since user has no foreign keys', async () => {
    await expect(repo.save(() => Promise.reject(pgError('23503')))).rejects.toThrow(
      '[FOREIGN_KEY_VIOLATION]'
    );
  });

  test('throws any other failure', async () => {
    await expect(repo.save(() => Promise.reject(pgError('23502')))).rejects.toThrow(
      '[NOT_NULL_VIOLATION]'
    );
  });
});

describe('remove', () => {
  test('returns IN_USE when another row still references the row', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = await repo.delete(() => Promise.reject(pgError('23503', 'post_author_fkey')));

    expect(result.isErr() && result.error).toMatchObject({ type: 'IN_USE', entity: 'user' });
  });
});

describe('run', () => {
  test('returns the errors its handlers map', async () => {
    const result = await repo.saveWithHandlers(() => Promise.reject(pgError('23502')));

    expect(result.isErr() && result.error).toEqual({ type: 'MISSING_FIELD' });
  });

  test('throws the failures it has no handler for', async () => {
    await expect(repo.saveWithHandlers(() => Promise.reject(pgError('23505')))).rejects.toThrow(
      '[DUPLICATE_KEY]'
    );
  });
});

describe('withDb', () => {
  test('runs the queries through the executor, and leaves the repo as it is', () => {
    const trx = {} as Kysely<DB>;

    const bound = repo.withDb(trx);

    expect(bound.queryBuilder).toBe(trx);
    expect(repo.queryBuilder).not.toBe(trx);
  });
});

describe('slow queries', () => {
  test('warns about a query slower than SLOW_QUERY_MS', async () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(60_000);

    await repo.findSomething(async () => 42);

    expect(consoleWarn).toHaveBeenCalledWith(
      '[repo] slow query',
      expect.objectContaining({ query: 'user.findSomething', ms: 60_000 })
    );
  });

  test('stays quiet for a fast query', async () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(1);

    await repo.findSomething(async () => 42);

    expect(consoleWarn).not.toHaveBeenCalled();
  });
});
