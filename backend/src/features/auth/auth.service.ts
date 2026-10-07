import type { UserService } from '../user/index.js';
import type { CreateUser } from '../user/user.schemas.ts';

/**
 * Use to build the auth service: `create-app.ts` passes the real user service, a test a fake one.
 * @param users the user service
 */
export function createAuthService(users: UserService) {
  return {
    /**
     * Use to register a new user.
     * @returns the saved user, or `DUPLICATE_KEY` for a taken name
     */
    async register(user: CreateUser) {
      return users.createUser(user);
    },
  };
}

/** The auth service, as `createAuthService` builds it. */
export type AuthService = ReturnType<typeof createAuthService>;
