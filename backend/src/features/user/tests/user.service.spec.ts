import bcrypt from 'bcrypt';
import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { describe, expect, test, vi } from 'vitest';
import type { DuplicateKey } from '../../../lib/repo/index.js';
import { createUserService, type UserRepo } from '../user.service.js';

const user = { id: 1, name: 'ivan', password: 'hash' };

/**
 * Use to build the service on a fake repo.
 * @param repo the fakes of the repo methods the test needs
 */
function serviceWith(repo: Partial<UserRepo>) {
  return createUserService({ findByName: vi.fn(), create: vi.fn(), ...repo });
}

describe('getUser', () => {
  test('returns the user with this name', async () => {
    const findByName = vi.fn<UserRepo['findByName']>(async () => ok(user));

    const result = await serviceWith({ findByName }).getUser('ivan');

    expect(result.isOk() && result.value).toEqual(user);
    expect(findByName).toHaveBeenCalledWith('ivan');
  });

  test('returns USER_NOT_FOUND when there is no such user', async () => {
    const findByName = vi.fn<UserRepo['findByName']>(async () => ok(undefined));

    const result = await serviceWith({ findByName }).getUser('nobody');

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('createUser', () => {
  test('saves the user with a bcrypt hash of the password', async () => {
    const create = vi.fn<UserRepo['create']>(async (created) => ok({ ...created, id: 1 }));

    const result = await serviceWith({ create }).createUser({ name: 'ivan', password: 'secret-1' });

    const saved = create.mock.calls[0]![0];
    expect(saved.name).toBe('ivan');
    expect(saved.password).not.toBe('secret-1');
    expect(await bcrypt.compare('secret-1', saved.password)).toBe(true);
    expect(result.isOk() && result.value).toEqual({ ...saved, id: 1 });
  });

  test("returns the repo's DUPLICATE_KEY as it is", async () => {
    const duplicate: DuplicateKey<'name'> = {
      type: 'DUPLICATE_KEY',
      entity: 'user',
      key: 'name',
      cause: new DatabaseError('test error', 0, 'error'),
    };
    const create = vi.fn<UserRepo['create']>(async () => err(duplicate));

    const result = await serviceWith({ create }).createUser({ name: 'ivan', password: 'secret-1' });

    expect(result.isErr() && result.error).toBe(duplicate);
  });
});
