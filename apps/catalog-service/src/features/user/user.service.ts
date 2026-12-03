import { err, ok, safeTry, type Result } from 'neverthrow';
import type { CoreServiceClient, CoreServiceUnavailable } from '../core-service-client/index.ts';
import { USER_NOT_FOUND, type UserNotFound } from './user.errors.ts';
import type { createUserRepo } from './user.repo.ts';
import type { UserWithAvatar } from './user.schemas.ts';

export function createUserService(deps: UserDeps) {
  return {
    /**
     * Copies the user from core-service, unless the copy has them already, so that a review can
     * point to them.
     *
     * @example
     * await userService.copyUser(7); // ok(undefined)
     * await userService.copyUser(99); // err(USER_NOT_FOUND) when core-service has no user 99
     * await userService.copyUser(8); // err(CORE_SERVICE_UNAVAILABLE) while core-service is down
     */
    async copyUser(userId: number): Promise<Result<void, UserNotFound | CoreServiceUnavailable>> {
      return safeTry(async function* () {
        if (yield* await deps.userRepo.has(userId)) return ok(undefined);

        const users = yield* await deps.coreServiceClient.getUsersBy({ userIds: [userId], names: [] });
        const user = users[0];
        if (user === undefined) return err(USER_NOT_FOUND);
        return deps.userRepo.save([{ id: user.id, name: user.name, avatar: user.avatar }]);
      });
    },

    /** The tag ids of the user's interests, which core-service keeps, in the user's order. */
    async getInterestTagIdsBy(
      userId: number
    ): Promise<Result<number[], UserNotFound | CoreServiceUnavailable>> {
      return safeTry(async function* () {
        const users = yield* await deps.coreServiceClient.getUsersBy({ userIds: [userId], names: [] });
        const user = users[0];
        if (user === undefined) return err(USER_NOT_FOUND);
        return ok(user.interestTagIds);
      });
    },

    /** Forwards to userRepo.updateIfCopied. */
    async updateCopy(user: UserWithAvatar): Promise<Result<void, never>> {
      return deps.userRepo.updateIfCopied(user);
    },

    /** Deletes the copy of the user, and with it their reviews. */
    async deleteCopy(userId: number): Promise<Result<void, never>> {
      return deps.userRepo.delete(userId);
    },
  };
}

export type UserDeps = {
  userRepo: Pick<ReturnType<typeof createUserRepo>, 'has' | 'save' | 'updateIfCopied' | 'delete'>;
  coreServiceClient: Pick<CoreServiceClient, 'getUsersBy'>;
};

export type UserService = ReturnType<typeof createUserService>;
