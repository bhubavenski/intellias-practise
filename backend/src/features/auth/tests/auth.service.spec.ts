import { ok } from 'neverthrow';
import { describe, expect, test, vi } from 'vitest';
import type { UserService } from '../../user/index.js';
import { createAuthService } from '../auth.service.js';

const credentials = { name: 'ivan', password: 'secret-1' };

/**
 * Use to build the service on a fake user service.
 * @param users the fakes of the user service functions the test needs
 */
function serviceWith(users: Partial<UserService>) {
  return createAuthService({ getUser: vi.fn(), createUser: vi.fn(), ...users });
}

describe('register', () => {
  test("creates the user and returns the user service's result", async () => {
    const createUser = vi.fn<UserService['createUser']>(async () => ok({ ...credentials, id: 1 }));

    const result = await serviceWith({ createUser }).register(credentials);

    expect(createUser).toHaveBeenCalledWith(credentials);
    expect(result.isOk() && result.value).toEqual({ ...credentials, id: 1 });
  });
});
