import { afterAll, beforeEach, expect, test } from 'vitest';
import { resetDb } from '../../../../test/reset-db.js';
import { db } from '../../../db/db.js';
import { userRepo } from '../../../features/user/user.repo.js';
import { transaction } from '../transaction.js';

beforeEach(resetDb);

afterAll(async () => {
  await db.destroy();
});

/** Use to list the names saved in `user`, to see what a transaction left behind. */
async function savedNames(): Promise<string[]> {
  const rows = await db.selectFrom('user').select('name').orderBy('name').execute();
  return rows.map((row) => row.name);
}

test('commits when the work returns ok', async () => {
  const result = await transaction(async (trx) => {
    await userRepo.withDb(trx).create({ name: 'ivan', password: 'hash' });
    return userRepo.withDb(trx).create({ name: 'maria', password: 'hash' });
  });

  expect(result.isOk()).toBe(true);
  expect(await savedNames()).toEqual(['ivan', 'maria']);
});

test('rolls back everything and returns the error when the work returns err', async () => {
  const result = await transaction(async (trx) => {
    await userRepo.withDb(trx).create({ name: 'ivan', password: 'hash' });
    return userRepo.withDb(trx).create({ name: 'ivan', password: 'another-hash' });
  });

  expect(result.isErr() && result.error).toMatchObject({ type: 'DUPLICATE_KEY', key: 'name' });
  expect(await savedNames()).toEqual([]);
});

test('rolls back everything and rethrows when the work throws', async () => {
  const work = transaction(async (trx) => {
    await userRepo.withDb(trx).create({ name: 'ivan', password: 'hash' });
    throw new Error('boom');
  });

  await expect(work).rejects.toThrow('boom');
  expect(await savedNames()).toEqual([]);
});
