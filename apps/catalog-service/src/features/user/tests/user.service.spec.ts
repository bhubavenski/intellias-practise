import { errAsync, ok, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { makeBackendUser } from '../../../../test/users.ts';
import { BACKEND_UNAVAILABLE } from '../../backend-client/backend-client.errors.ts';
import { USER_NOT_FOUND } from '../user.errors.ts';
import { createUserService, type UserDeps, type UserService } from '../user.service.ts';

const portrait = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 400, height: 400 };
const ivan = makeBackendUser(7, 'ivan', { avatar: portrait, interestTagIds: [3, 1] });

let deps: { [K in keyof UserDeps]: Mocked<UserDeps[K]> };
let userService: UserService;

beforeEach(() => {
  deps = {
    userRepo: {
      has: vi.fn(async () => ok(false)),
      save: vi.fn(async () => ok(undefined)),
      updateIfCopied: vi.fn(async () => ok(undefined)),
      delete: vi.fn(async () => ok(undefined)),
    },
    backendClient: { getUsersBy: vi.fn(() => okAsync([ivan])) },
  };
  userService = createUserService(deps);
});

describe('copyUser', () => {
  test("copies the backend's user with their name and avatar", async () => {
    (await userService.copyUser(7))._unsafeUnwrap();

    expect(deps.backendClient.getUsersBy).toHaveBeenCalledExactlyOnceWith({
      userIds: [7],
      names: [],
    });
    expect(deps.userRepo.save).toHaveBeenCalledExactlyOnceWith([
      { id: 7, name: 'ivan', avatar: portrait },
    ]);
  });

  test('asks the backend nothing for a user whom the copy has', async () => {
    deps.userRepo.has.mockImplementation(async () => ok(true));

    (await userService.copyUser(7))._unsafeUnwrap();

    expect(deps.backendClient.getUsersBy).not.toHaveBeenCalled();
    expect(deps.userRepo.save).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND for a user whom the backend does not have', async () => {
    deps.backendClient.getUsersBy.mockImplementation(() => okAsync([]));

    expect((await userService.copyUser(99))._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
    expect(deps.userRepo.save).not.toHaveBeenCalled();
  });

  test('returns BACKEND_UNAVAILABLE while the backend does not answer', async () => {
    deps.backendClient.getUsersBy.mockImplementation(() => errAsync(BACKEND_UNAVAILABLE));

    expect((await userService.copyUser(7))._unsafeUnwrapErr()).toEqual(BACKEND_UNAVAILABLE);
  });
});

describe('getInterestTagIdsBy', () => {
  test("answers the tag ids of the user's interests, in the user's order", async () => {
    expect((await userService.getInterestTagIdsBy(7))._unsafeUnwrap()).toEqual([3, 1]);
  });

  test('returns USER_NOT_FOUND for a user whom the backend does not have', async () => {
    deps.backendClient.getUsersBy.mockImplementation(() => okAsync([]));

    expect((await userService.getInterestTagIdsBy(99))._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
  });
});
