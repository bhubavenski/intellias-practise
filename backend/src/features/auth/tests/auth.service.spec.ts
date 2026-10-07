import bcrypt from 'bcrypt';
import { err, ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { UserService } from '../../user/index.js';
import { createAuthService, type AuthService } from '../auth.service.js';

const credentials = { name: 'ivan', password: 'secret-1' };

/**
 * Use to fake a saved user whose password is `password`.
 * @param password the password in plain text
 */
let users: Mocked<UserService>;
let service: AuthService;

beforeEach(() => {
  users = { getUser: vi.fn(), createUser: vi.fn() };
  service = createAuthService(users);
});

async function savedUserWith(password: string) {
  return { id: 1, name: 'ivan', password: await bcrypt.hash(password, 4) };
}

describe('signin', () => {
  test('returns a success message for the right password', async () => {
    const user = await savedUserWith('secret-1');
    users.getUser.mockImplementation(async () => ok(user));

    const result = await service.signin(credentials);

    expect(result.isOk() && result.value).toEqual({ message: 'Signed in successfully' });
    expect(users.getUser).toHaveBeenCalledWith('ivan');
  });

  test('returns WRONG_PASSWORD for a wrong password', async () => {
    const user = await savedUserWith('another-password');
    users.getUser.mockImplementation(async () => ok(user));

    const result = await service.signin(credentials);

    expect(result.isErr() && result.error).toEqual({ type: 'WRONG_PASSWORD' });
  });

  test('returns USER_NOT_FOUND from getUser as it is', async () => {
    users.getUser.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await service.signin(credentials);

    expect(result.isErr() && result.error).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('register', () => {
  test("creates the user and returns the user service's result", async () => {
    users.createUser.mockImplementation(async () => ok({ ...credentials, id: 1 }));

    const result = await service.register(credentials);

    expect(users.createUser).toHaveBeenCalledWith(credentials);
    expect(result.isOk() && result.value).toEqual({ ...credentials, id: 1 });
  });
});
