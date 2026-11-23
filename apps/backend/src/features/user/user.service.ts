import bcrypt from 'bcrypt';
import { err, ok, safeTry, type Result } from 'neverthrow';
import type { DuplicateKey } from '../../lib/repo/index.ts';
import {
  EMAIL_TAKEN,
  NAME_TAKEN,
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

export function createUserService(userRepo: UserRepo) {
  /**
   * Postgres reports one of the unique keys a row violates, in an order it doesn't promise, so the
   * name is looked up when it reports another one. `key` is undefined when the constraint catalog
   * is stale.
   */
  async function toTakenError(
    duplicate: DuplicateKey<'name' | 'email'>,
    name: string
  ): Promise<NameTaken | EmailTaken> {
    switch (duplicate.key) {
      case 'name':
        return NAME_TAKEN;
      case 'email':
      case undefined: {
        const sameName = await userRepo.findByName(name);
        const nameIsTaken = sameName.map((user) => user !== undefined).unwrapOr(false);
        return nameIsTaken ? NAME_TAKEN : EMAIL_TAKEN;
      }
      default: {
        const unhandled: never = duplicate.key;
        throw new Error('Unhandled unique key of user', { cause: unhandled });
      }
    }
  }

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

      const created = await userRepo.create({ ...user, password: passwordHash });
      if (created.isOk()) return ok(created.value);

      return err(await toTakenError(created.error, user.name));
    },

    async updateEmail(
      id: number,
      setting: EmailSetting
    ): Promise<Result<EmailSetting, UserNotFound | EmailTaken>> {
      const updated = await userRepo.updateEmail(id, setting);
      if (updated.isErr()) return err(EMAIL_TAKEN);

      return updated.value ? ok(setting) : err(USER_NOT_FOUND);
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

export type UserService = ReturnType<typeof createUserService>;
