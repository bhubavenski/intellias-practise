import bcrypt from 'bcrypt';
import { err, ok, safeTry } from 'neverthrow';
import type { UserService } from '../user/index.js';
import type { CreateUser } from '../user/user.schemas.ts';

/** The password doesn't match the user's. */
export type WrongPassword = { type: 'WRONG_PASSWORD' };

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

    /**
     * Use to check a user's credentials.
     * @returns a success message, or `USER_NOT_FOUND` / `WRONG_PASSWORD`
     */
    async signin(user: CreateUser) {
      return safeTry(async function* () {
        const found = yield* await users.getUser(user.name);

        const matches = await bcrypt.compare(user.password, found.password);
        if (!matches) return err<never, WrongPassword>({ type: 'WRONG_PASSWORD' });

        return ok({ message: 'Signed in successfully' });
      });
    },
  };
}

/** The auth service, as `createAuthService` builds it. */
export type AuthService = ReturnType<typeof createAuthService>;
