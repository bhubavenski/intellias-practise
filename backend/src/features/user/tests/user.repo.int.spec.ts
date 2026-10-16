import { describe, expect, test } from 'vitest';
import { db } from '../../../db/db.js';
import { userRepo } from '../user.repo.js';

const user = { name: 'ivan', password: 'hash' };

describe('create', () => {
  test('saves the user and returns its id and name, without the password hash', async () => {
    const result = await userRepo.create(user);

    expect(result.isOk() && result.value).toEqual({ id: 1, name: user.name });
  });

  test('returns DUPLICATE_KEY for a taken name', async () => {
    await userRepo.create(user);

    const result = await userRepo.create({ ...user, password: 'another-hash' });

    expect(result.isErr() && result.error).toMatchObject({
      type: 'DUPLICATE_KEY',
      entity: 'user',
      key: 'name',
    });
  });
});

describe('findByName', () => {
  test('returns the user with this name', async () => {
    await userRepo.create(user);

    const result = await userRepo.findByName('ivan');

    expect(result.isOk() && result.value).toEqual({ ...user, id: 1 });
  });

  test('returns undefined for an unknown name', async () => {
    const result = await userRepo.findByName('nobody');

    expect(result.isOk() && result.value).toBeUndefined();
  });
});

describe('findById', () => {
  test('returns the user with this id, without the password hash', async () => {
    await userRepo.create(user);

    const result = await userRepo.findById(1);

    expect(result.isOk() && result.value).toEqual({ id: 1, name: user.name });
  });

  test('returns undefined for an unknown id', async () => {
    const result = await userRepo.findById(1);

    expect(result.isOk() && result.value).toBeUndefined();
  });
});

describe('findPasswordHashById', () => {
  test('returns the password hash of the user with this id', async () => {
    await userRepo.create(user);

    const result = await userRepo.findPasswordHashById(1);

    expect(result.isOk() && result.value).toBe(user.password);
  });

  test('returns undefined for an unknown id', async () => {
    const result = await userRepo.findPasswordHashById(1);

    expect(result.isOk() && result.value).toBeUndefined();
  });
});

describe('delete', () => {
  const anotherUser = { name: 'maria', password: 'another-hash' };
  const expiresAt = new Date('2030-01-01T00:00:00Z');

  test('deletes the user with this id and returns true, and keeps the other users', async () => {
    const { id } = (await userRepo.create(user))._unsafeUnwrap();
    await userRepo.create(anotherUser);

    const result = await userRepo.delete(id);

    expect(result.isOk() && result.value).toBe(true);
    expect(await db.selectFrom('user').select('name').execute()).toEqual([{ name: 'maria' }]);
  });

  test('returns false for an unknown id', async () => {
    const result = await userRepo.delete(1);

    expect(result.isOk() && result.value).toBe(false);
  });

  test("deletes the user's refresh tokens with them, and keeps the other users' tokens", async () => {
    const { id } = (await userRepo.create(user))._unsafeUnwrap();
    const { id: anotherId } = (await userRepo.create(anotherUser))._unsafeUnwrap();
    await db
      .insertInto('refresh_token')
      .values([
        { id: 'token-1', userId: id, expiresAt },
        { id: 'token-2', userId: id, expiresAt },
        { id: 'token-3', userId: anotherId, expiresAt },
      ])
      .execute();

    await userRepo.delete(id);

    expect(await db.selectFrom('refresh_token').select(['id', 'userId']).execute()).toEqual([
      { id: 'token-3', userId: anotherId },
    ]);
  });
});
