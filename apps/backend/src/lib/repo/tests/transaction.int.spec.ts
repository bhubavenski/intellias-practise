import { expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import { createUserRepo } from '../../../features/user/user.repo.ts';
import { transaction } from '../transaction.ts';

async function savedNames(): Promise<string[]> {
  const rows = await db.selectFrom('user').select('name').orderBy('name').execute();
  return rows.map((row) => row.name);
}

test('commits when the work returns ok', async () => {
  const result = await transaction(db, async (trx) => {
    const userRepoInTransaction = createUserRepo(trx);
    await userRepoInTransaction.create(makeNewUser('ivan'));
    return userRepoInTransaction.create(makeNewUser('maria'));
  });

  expect(result.isOk()).toBe(true);
  expect(await savedNames()).toEqual(['ivan', 'maria']);
});

test('rolls back everything and returns the error when the work returns err', async () => {
  const result = await transaction(db, async (trx) => {
    const userRepoInTransaction = createUserRepo(trx);
    await userRepoInTransaction.create(makeNewUser('ivan'));
    return userRepoInTransaction.create(makeNewUser('ivan'));
  });

  expect(result.isErr() && result.error).toMatchObject({ type: 'DUPLICATE_KEY', key: 'name' });
  expect(await savedNames()).toEqual([]);
});

test('rolls back everything and rethrows when the work throws', async () => {
  const work = transaction(db, async (trx) => {
    await createUserRepo(trx).create(makeNewUser('ivan'));
    throw new Error('boom');
  });

  await expect(work).rejects.toThrow('boom');
  expect(await savedNames()).toEqual([]);
});
