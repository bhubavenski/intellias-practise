import bcrypt from 'bcrypt';
import { err, ok, safeTry } from 'neverthrow';
import type { UserService } from '../user/index.js';
import type { CreateUser } from '../user/user.schemas.ts';

export type WrongPassword = { type: 'WRONG_PASSWORD' };

export function createAuthService(users: UserService) {
  return {
    async register(user: CreateUser) {
      return users.createUser(user);
    },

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

export type AuthService = ReturnType<typeof createAuthService>;
