import bcrypt from 'bcrypt';
import { err, ok, safeTry, type Result } from 'neverthrow';
import {
  USER_NOT_FOUND,
  WRONG_PASSWORD,
  type EmailTaken,
  type NameTaken,
  type UserNotFound,
  type WrongPassword,
} from './user.errors.ts';
import type { createUserRepo } from './user.repo.ts';
import type {
  Account,
  CreateUser,
  EmailSetting,
  User,
  UserWithPasswordHash,
} from './user.schemas.ts';
import { hashPassword } from './user.utils.ts';

export function createUserService(userRepo: UserRepo) {
  return {
    async getUserWithPasswordHashBy(
      name: string
    ): Promise<Result<UserWithPasswordHash, UserNotFound>> {
      const found = await userRepo.findByName(name);

      return found.andThen((user) => (user ? ok(user) : err(USER_NOT_FOUND)));
    },

    async getUserBy(id: number): Promise<Result<User, UserNotFound>> {
      const found = await userRepo.findById(id);

      return found.andThen((user) => (user ? ok(user) : err(USER_NOT_FOUND)));
    },

    async getAccountBy(id: number): Promise<Result<Account, UserNotFound>> {
      const found = await userRepo.findAccountById(id);

      return found.andThen((account) => (account ? ok(account) : err(USER_NOT_FOUND)));
    },

    /** NAME_TAKEN when both the name and the email are taken. */
    async createUser(user: CreateUser): Promise<Result<User, NameTaken | EmailTaken>> {
      const passwordHash = await hashPassword(user.password);

      return userRepo.create({ ...user, password: passwordHash });
    },

    async updateEmail(
      id: number,
      setting: EmailSetting
    ): Promise<Result<EmailSetting, UserNotFound | EmailTaken>> {
      const updated = await userRepo.updateEmail(id, setting);

      return updated.andThen((found) => (found ? ok(setting) : err(USER_NOT_FOUND)));
    },

    async deleteAccount(
      id: number,
      password: string
    ): Promise<Result<void, UserNotFound | WrongPassword>> {
      return safeTry(async function* () {
        const passwordHash = yield* await userRepo.findPasswordHashById(id);
        if (passwordHash === undefined) return err(USER_NOT_FOUND);

        const matches = await bcrypt.compare(password, passwordHash);
        if (!matches) return err(WRONG_PASSWORD);

        const deleted = yield* await userRepo.delete(id);
        return deleted ? ok(undefined) : err(USER_NOT_FOUND);
      });
    },
  };
}

export type UserRepo = Pick<
  ReturnType<typeof createUserRepo>,
  | 'findByName'
  | 'findById'
  | 'findAccountById'
  | 'findPasswordHashById'
  | 'create'
  | 'updateEmail'
  | 'delete'
>;

export type UserService = ReturnType<typeof createUserService>;
