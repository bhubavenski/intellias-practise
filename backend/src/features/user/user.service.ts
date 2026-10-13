import bcrypt from 'bcrypt';
import { err, ok, safeTry, type Result } from 'neverthrow';
import type { DuplicateKey } from '../../lib/repo/index.ts';
import type { userRepo } from './user.repo.ts';
import type { CreateUser, User, UserWithPasswordHash } from './user.schemas.ts';

const PASSWORD_SALT_ROUNDS = 10;

export type UserNotFound = { type: 'USER_NOT_FOUND' };

export type WrongPassword = { type: 'WRONG_PASSWORD' };

export type UserRepo = Pick<
  typeof userRepo,
  'findByName' | 'findById' | 'findPasswordHashById' | 'create' | 'delete'
>;

export function createUserService(repo: UserRepo) {
  return {
    async getUser(name: string): Promise<Result<UserWithPasswordHash, UserNotFound>> {
      const found = await repo.findByName(name);

      return found.andThen((user) =>
        user ? ok(user) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' })
      );
    },

    async getUserById(id: number): Promise<Result<User, UserNotFound>> {
      const found = await repo.findById(id);

      return found.andThen((user) =>
        user ? ok(user) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' })
      );
    },

    async createUser(user: CreateUser): Promise<Result<User, DuplicateKey<'name'>>> {
      const passwordHash = await bcrypt.hash(user.password, PASSWORD_SALT_ROUNDS);

      return repo.create({ ...user, password: passwordHash });
    },

    async deleteAccount(
      id: number,
      password: string
    ): Promise<Result<void, UserNotFound | WrongPassword>> {
      return safeTry(async function* () {
        const passwordHash = yield* await repo.findPasswordHashById(id);
        if (passwordHash === undefined) {
          return err<never, UserNotFound>({ type: 'USER_NOT_FOUND' });
        }

        const matches = await bcrypt.compare(password, passwordHash);
        if (!matches) return err<never, WrongPassword>({ type: 'WRONG_PASSWORD' });

        const deleted = yield* await repo.delete(id);
        return deleted ? ok(undefined) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' });
      });
    },
  };
}

export type UserService = ReturnType<typeof createUserService>;
