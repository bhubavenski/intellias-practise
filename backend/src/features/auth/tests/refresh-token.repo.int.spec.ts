import { describe, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.js';
import { userRepo } from '../../user/user.repo.js';
import { refreshTokenRepo } from '../refresh-token.repo.js';

const expiresAt = new Date('2030-01-01T00:00:00Z');

async function savedUserId() {
  return (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
}

describe('create and exists', () => {
  test('stores a token that exists afterwards', async () => {
    const userId = await savedUserId();

    expect((await refreshTokenRepo.create({ id: 'token-1', userId, expiresAt })).isOk()).toBe(true);

    expect((await refreshTokenRepo.exists('token-1'))._unsafeUnwrap()).toBe(true);
    expect((await refreshTokenRepo.exists('token-2'))._unsafeUnwrap()).toBe(false);
  });

  test('returns INVALID_REF for a user that does not exist', async () => {
    const result = await refreshTokenRepo.create({ id: 'token-1', userId: 999, expiresAt });

    expect(result._unsafeUnwrapErr()).toMatchObject({
      type: 'INVALID_REF',
      entity: 'refresh_token',
      key: 'userId',
    });
  });
});

describe('delete', () => {
  test('removes the token, and is fine with one that is not there', async () => {
    const userId = await savedUserId();
    await refreshTokenRepo.create({ id: 'token-1', userId, expiresAt });

    expect((await refreshTokenRepo.delete('token-1')).isOk()).toBe(true);
    expect((await refreshTokenRepo.delete('token-1')).isOk()).toBe(true);

    expect((await refreshTokenRepo.exists('token-1'))._unsafeUnwrap()).toBe(false);
  });

  test("goes away with its user", async () => {
    const userId = await savedUserId();
    await refreshTokenRepo.create({ id: 'token-1', userId, expiresAt });

    await db.deleteFrom('user').where('id', '=', userId).execute();

    expect((await refreshTokenRepo.exists('token-1'))._unsafeUnwrap()).toBe(false);
  });
});
