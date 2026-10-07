import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { resetDb } from '../../../../test/reset-db.js';
import { db } from '../../../db/db.js';
import { userRepo } from '../user.repo.js';

beforeEach(resetDb);

afterAll(async () => {
  await db.destroy();
});

const user = { name: 'ivan', password: 'hash' };

describe('create', () => {
  test('saves the user and returns it with its id', async () => {
    const result = await userRepo.create(user);

    expect(result.isOk() && result.value).toEqual({ ...user, id: 1 });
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
