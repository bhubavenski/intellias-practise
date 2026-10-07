import bcrypt from 'bcrypt';
import { err, ok } from 'neverthrow';
import type { userRepo } from './user.repo.js';
import type { CreateUser, User } from './user.schemas.js';

const PASSWORD_SALT_ROUNDS = 10;

/** No user has the requested name. */
export type UserNotFound = { type: 'USER_NOT_FOUND' };

/** The user repo methods the service needs. */
export type UserRepo = Pick<typeof userRepo, 'findByName' | 'create'>;

/**
 * Use to build the user service: `create-app.ts` passes the real repo, a test a fake one.
 * @param repo the user repo
 */
export function createUserService(repo: UserRepo) {
  return {
    /**
     * Use to look a user up by name.
     * @returns the user, or `USER_NOT_FOUND`
     */
    async getUser(name: string) {
      const found = await repo.findByName(name);

      return found.andThen((user) =>
        user ? ok<User>(user) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' })
      );
    },

    /**
     * Use to save a new user; hashes its password.
     * @returns the saved user, or the repo's `DUPLICATE_KEY` for a taken name
     */
    async createUser(user: CreateUser) {
      const passwordHash = await bcrypt.hash(user.password, PASSWORD_SALT_ROUNDS);

      return repo.create({ ...user, password: passwordHash });
    },
  };
}

/** The user service, as `createUserService` builds it. */
export type UserService = ReturnType<typeof createUserService>;
