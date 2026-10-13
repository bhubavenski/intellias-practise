import bcrypt from 'bcrypt';
import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { DuplicateKey } from '../../../lib/repo/index.ts';
import { createUserService, type UserRepo, type UserService } from '../user.service.ts';

const user = { id: 1, name: 'ivan' };
const userWithPasswordHash = { ...user, password: 'hash' };

let repo: Mocked<UserRepo>;
let service: UserService;

beforeEach(() => {
  repo = { findByName: vi.fn(), findById: vi.fn(), create: vi.fn() };
  service = createUserService(repo);
});

describe('getUser', () => {
  test('returns the user with this name, with its password hash', async () => {
    repo.findByName.mockImplementation(async () => ok(userWithPasswordHash));

    const result = await service.getUser('ivan');

    expect(result.isOk() && result.value).toEqual(userWithPasswordHash);
    expect(repo.findByName).toHaveBeenCalledWith('ivan');
  });

  test('returns USER_NOT_FOUND when there is no such user', async () => {
    repo.findByName.mockImplementation(async () => ok(undefined));

    const result = await service.getUser('nobody');

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('getUserById', () => {
  test('returns the user with this id', async () => {
    repo.findById.mockImplementation(async () => ok(user));

    const result = await service.getUserById(1);

    expect(result.isOk() && result.value).toEqual(user);
    expect(repo.findById).toHaveBeenCalledWith(1);
  });

  test('returns USER_NOT_FOUND when there is no such user', async () => {
    repo.findById.mockImplementation(async () => ok(undefined));

    const result = await service.getUserById(2);

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('createUser', () => {
  test('saves the user with a bcrypt hash of the password', async () => {
    repo.create.mockImplementation(async ({ name }) => ok({ id: 1, name }));

    const result = await service.createUser({ name: 'ivan', password: 'secret-1' });

    const saved = repo.create.mock.calls[0]![0];
    expect(saved.name).toBe('ivan');
    expect(saved.password).not.toBe('secret-1');
    expect(await bcrypt.compare('secret-1', saved.password)).toBe(true);
    expect(result.isOk() && result.value).toEqual(user);
  });

  test("returns the repo's DUPLICATE_KEY for a taken name", async () => {
    const duplicate: DuplicateKey<'name'> = {
      type: 'DUPLICATE_KEY',
      entity: 'user',
      key: 'name',
      cause: new DatabaseError('test error', 0, 'error'),
    };
    repo.create.mockImplementation(async () => err(duplicate));

    const result = await service.createUser({ name: 'ivan', password: 'secret-1' });

    expect(result.isErr() && result.error).toBe(duplicate);
  });
});
