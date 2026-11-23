import bcrypt from 'bcrypt';
import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { DuplicateKey } from '../../../lib/repo/index.ts';
import { createUserService, type UserRepo, type UserService } from '../user.service.ts';

const user = { id: 1, name: 'ivan' };
const userWithPasswordHash = { ...user, password: 'hash' };
const account = { ...user, email: 'Ivan.Petrov@Example.com', emailIsPublic: false, avatar: null };
const newUser = { name: 'ivan', password: 'secret-1', email: 'Ivan.Petrov@Example.com' };

function duplicateOn<K extends 'name' | 'email'>(key: K | undefined): DuplicateKey<K> {
  return {
    type: 'DUPLICATE_KEY',
    entity: 'user',
    key,
    cause: new DatabaseError('duplicate key value violates unique constraint', 0, 'error'),
  };
}

let userRepo: Mocked<UserRepo>;
let userService: UserService;

beforeEach(() => {
  userRepo = {
    findByName: vi.fn(),
    findById: vi.fn(),
    findAccountById: vi.fn(),
    findPasswordHashById: vi.fn(),
    create: vi.fn(),
    updateEmail: vi.fn(),
    delete: vi.fn(),
  };
  userService = createUserService(userRepo);
});

describe('getUserWithPasswordHashBy', () => {
  test('returns the user with this name, with its password hash', async () => {
    userRepo.findByName.mockImplementation(async () => ok(userWithPasswordHash));

    const result = await userService.getUserWithPasswordHashBy('ivan');

    expect(result.isOk() && result.value).toEqual(userWithPasswordHash);
    expect(userRepo.findByName).toHaveBeenCalledWith('ivan');
  });

  test('returns USER_NOT_FOUND when there is no such user', async () => {
    userRepo.findByName.mockImplementation(async () => ok(undefined));

    const result = await userService.getUserWithPasswordHashBy('nobody');

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('getUserBy', () => {
  test('returns the user with this id', async () => {
    userRepo.findById.mockImplementation(async () => ok(user));

    const result = await userService.getUserBy(1);

    expect(result.isOk() && result.value).toEqual(user);
    expect(userRepo.findById).toHaveBeenCalledWith(1);
  });

  test('returns USER_NOT_FOUND when there is no such user', async () => {
    userRepo.findById.mockImplementation(async () => ok(undefined));

    const result = await userService.getUserBy(2);

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('getAccountBy', () => {
  test('returns the user with this id, with their email', async () => {
    userRepo.findAccountById.mockImplementation(async () => ok(account));

    const result = await userService.getAccountBy(1);

    expect(result.isOk() && result.value).toEqual(account);
    expect(userRepo.findAccountById).toHaveBeenCalledWith(1);
  });

  test('returns USER_NOT_FOUND when there is no such user', async () => {
    userRepo.findAccountById.mockImplementation(async () => ok(undefined));

    const result = await userService.getAccountBy(2);

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('createUser', () => {
  test('saves the user, and their email as written, with a bcrypt hash of the password', async () => {
    userRepo.create.mockImplementation(async ({ name }) => ok({ id: 1, name }));

    const result = await userService.createUser(newUser);

    const saved = userRepo.create.mock.calls[0]![0];
    expect(saved).toMatchObject({ name: 'ivan', email: 'Ivan.Petrov@Example.com' });
    expect(saved.password).not.toBe('secret-1');
    expect(await bcrypt.compare('secret-1', saved.password)).toBe(true);
    expect(result.isOk() && result.value).toEqual(user);
  });

  test('returns NAME_TAKEN for DUPLICATE_KEY on name, without looking the name up', async () => {
    userRepo.create.mockImplementation(async () => err(duplicateOn('name')));

    const result = await userService.createUser(newUser);

    expect(result.isErr() && result.error).toEqual({ type: 'NAME_TAKEN' });
    expect(userRepo.findByName).not.toHaveBeenCalled();
  });

  test.each<{ key: DuplicateKey<'email'>['key']; on: string }>([
    { key: 'email', on: 'email' },
    { key: undefined, on: 'a constraint missing from the catalog' },
  ])(
    'returns EMAIL_TAKEN for DUPLICATE_KEY on $on while the name is free',
    async ({ key }) => {
      userRepo.create.mockImplementation(async () => err(duplicateOn(key)));
      userRepo.findByName.mockImplementation(async () => ok(undefined));

      const result = await userService.createUser(newUser);

      expect(result.isErr() && result.error).toEqual({ type: 'EMAIL_TAKEN' });
      expect(userRepo.findByName).toHaveBeenCalledWith('ivan');
    }
  );

  test('returns NAME_TAKEN for DUPLICATE_KEY on email when the name is taken too', async () => {
    userRepo.create.mockImplementation(async () => err(duplicateOn('email')));
    userRepo.findByName.mockImplementation(async () => ok(userWithPasswordHash));

    const result = await userService.createUser(newUser);

    expect(result.isErr() && result.error).toEqual({ type: 'NAME_TAKEN' });
  });
});

describe('updateEmail', () => {
  const setting = { email: 'ivan@example.org', isPublic: true };

  test('stores the email and whether it is public, and returns them', async () => {
    userRepo.updateEmail.mockImplementation(async () => ok(true));

    const result = await userService.updateEmail(1, setting);

    expect(result.isOk() && result.value).toEqual(setting);
    expect(userRepo.updateEmail).toHaveBeenCalledExactlyOnceWith(1, setting);
  });

  test('returns EMAIL_TAKEN for DUPLICATE_KEY on email', async () => {
    userRepo.updateEmail.mockImplementation(async () => err(duplicateOn('email')));

    const result = await userService.updateEmail(1, setting);

    expect(result.isErr() && result.error).toEqual({ type: 'EMAIL_TAKEN' });
  });

  test('returns USER_NOT_FOUND when there is no user with this id', async () => {
    userRepo.updateEmail.mockImplementation(async () => ok(false));

    const result = await userService.updateEmail(1, setting);

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('deleteAccount', () => {
  beforeEach(async () => {
    const passwordHash = await bcrypt.hash('secret-1', 4);
    userRepo.findPasswordHashById.mockImplementation(async () => ok(passwordHash));
    userRepo.delete.mockImplementation(async () => ok(true));
  });

  test('deletes the user when the password matches', async () => {
    const result = await userService.deleteAccount(1, 'secret-1');

    expect(result.isOk()).toBe(true);
    expect(userRepo.findPasswordHashById).toHaveBeenCalledExactlyOnceWith(1);
    expect(userRepo.delete).toHaveBeenCalledExactlyOnceWith(1);
  });

  test('returns WRONG_PASSWORD for a wrong password, without deleting the user', async () => {
    const result = await userService.deleteAccount(1, 'wrong-password');

    expect(result.isErr() && result.error).toEqual({ type: 'WRONG_PASSWORD' });
    expect(userRepo.delete).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when there is no user with this id, without deleting', async () => {
    userRepo.findPasswordHashById.mockImplementation(async () => ok(undefined));

    const result = await userService.deleteAccount(1, 'secret-1');

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
    expect(userRepo.delete).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user is deleted after the password check', async () => {
    userRepo.delete.mockImplementation(async () => ok(false));

    const result = await userService.deleteAccount(1, 'secret-1');

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
  });
});
