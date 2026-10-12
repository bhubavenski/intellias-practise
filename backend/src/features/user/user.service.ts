import bcrypt from 'bcrypt';
import { err, ok } from 'neverthrow';
import type { userRepo } from './user.repo.js';
import type { CreateUser, User } from './user.schemas.js';

const PASSWORD_SALT_ROUNDS = 10;

export type UserNotFound = { type: 'USER_NOT_FOUND' };

export type UserRepo = Pick<typeof userRepo, 'findByName' | 'create'>;

export function createUserService(repo: UserRepo) {
  return {
    async getUser(name: string) {
      const found = await repo.findByName(name);

      return found.andThen((user) =>
        user ? ok<User>(user) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' })
      );
    },

    async createUser(user: CreateUser) {
      const passwordHash = await bcrypt.hash(user.password, PASSWORD_SALT_ROUNDS);

      return repo.create({ ...user, password: passwordHash });
    },
  };
}

export type UserService = ReturnType<typeof createUserService>;
