import bcrypt from 'bcrypt';
import { err, ok, safeTry, type Result } from 'neverthrow';
import type { DuplicateKey } from '../../lib/repo/index.ts';
import type { userRepo } from './user.repo.ts';
import type {
  Account,
  CreateUser,
  EmailSetting,
  User,
  UserWithPasswordHash,
} from './user.schemas.ts';

export const PASSWORD_SALT_ROUNDS = 10;

export type UserNotFound = { type: 'USER_NOT_FOUND' };

export type WrongPassword = { type: 'WRONG_PASSWORD' };

export type NameTaken = { type: 'NAME_TAKEN' };

export type EmailTaken = { type: 'EMAIL_TAKEN' };

export type UserRepo = Pick<
  typeof userRepo,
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
        return { type: 'NAME_TAKEN' };
      case 'email':
      case undefined: {
        const sameName = await userRepo.findByName(name);
        const nameIsTaken = sameName.map((user) => user !== undefined).unwrapOr(false);
        return nameIsTaken ? { type: 'NAME_TAKEN' } : { type: 'EMAIL_TAKEN' };
      }
      default: {
        const unhandled: never = duplicate.key;
        throw new Error('Unhandled unique key of user', { cause: unhandled });
      }
    }
  }

  return {
    async getUser(name: string): Promise<Result<UserWithPasswordHash, UserNotFound>> {
      const found = await userRepo.findByName(name);

      return found.andThen((user) =>
        user ? ok(user) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' })
      );
    },

    async getUserById(id: number): Promise<Result<User, UserNotFound>> {
      const found = await userRepo.findById(id);

      return found.andThen((user) =>
        user ? ok(user) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' })
      );
    },

    async getAccount(id: number): Promise<Result<Account, UserNotFound>> {
      const found = await userRepo.findAccountById(id);

      return found.andThen((account) =>
        account ? ok(account) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' })
      );
    },

    /** NAME_TAKEN when both the name and the email are taken. */
    async createUser(user: CreateUser): Promise<Result<User, NameTaken | EmailTaken>> {
      const passwordHash = await bcrypt.hash(user.password, PASSWORD_SALT_ROUNDS);

      const created = await userRepo.create({ ...user, password: passwordHash });
      if (created.isOk()) return ok(created.value);

      return err(await toTakenError(created.error, user.name));
    },

    async updateEmail(
      id: number,
      setting: EmailSetting
    ): Promise<Result<EmailSetting, UserNotFound | EmailTaken>> {
      const updated = await userRepo.updateEmail(id, setting);
      if (updated.isErr()) return err<never, EmailTaken>({ type: 'EMAIL_TAKEN' });

      return updated.value ? ok(setting) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' });
    },

    async deleteAccount(
      id: number,
      password: string
    ): Promise<Result<void, UserNotFound | WrongPassword>> {
      return safeTry(async function* () {
        const passwordHash = yield* await userRepo.findPasswordHashById(id);
        if (passwordHash === undefined) {
          return err<never, UserNotFound>({ type: 'USER_NOT_FOUND' });
        }

        const matches = await bcrypt.compare(password, passwordHash);
        if (!matches) return err<never, WrongPassword>({ type: 'WRONG_PASSWORD' });

        const deleted = yield* await userRepo.delete(id);
        return deleted ? ok(undefined) : err<never, UserNotFound>({ type: 'USER_NOT_FOUND' });
      });
    },
  };
}

export type UserService = ReturnType<typeof createUserService>;
