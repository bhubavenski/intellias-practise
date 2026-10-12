import { ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { UserService } from '../../user/index.js';
import { createAuthService, type AuthService } from '../auth.service.js';

const credentials = { name: 'ivan', password: 'secret-1' };

let users: Mocked<UserService>;
let service: AuthService;

beforeEach(() => {
  users = { getUser: vi.fn(), createUser: vi.fn() };
  service = createAuthService(users);
});

describe('register', () => {
  test("creates the user and returns the user service's result", async () => {
    users.createUser.mockImplementation(async () => ok({ ...credentials, id: 1 }));

    const result = await service.register(credentials);

    expect(users.createUser).toHaveBeenCalledWith(credentials);
    expect(result.isOk() && result.value).toEqual({ ...credentials, id: 1 });
  });
});
