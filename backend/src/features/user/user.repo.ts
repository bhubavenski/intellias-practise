import { BaseRepo } from '../../lib/repo/index.js';
import type {
  Account,
  CreateUser,
  EmailSetting,
  User,
  UserWithPasswordHash,
} from './user.schemas.ts';

class UserRepo extends BaseRepo<'user'> {
  constructor() {
    super('user');
  }

  findByName(name: string) {
    return this.read<UserWithPasswordHash | undefined>(() =>
      this.db
        .selectFrom('user')
        .select(['id', 'name', 'password'])
        .where('name', '=', name)
        .executeTakeFirst()
    );
  }

  findById(id: number) {
    return this.read<User | undefined>(() =>
      this.db
        .selectFrom('user')
        .select(['id', 'name'])
        .where('id', '=', id)
        .executeTakeFirst()
    );
  }

  findAccountById(id: number) {
    return this.read<Account | undefined>(() =>
      this.db
        .selectFrom('user')
        .select(['id', 'name', 'email', 'emailIsPublic'])
        .where('id', '=', id)
        .executeTakeFirst()
    );
  }

  async findPasswordHashById(id: number) {
    const found = await this.read(() =>
      this.db.selectFrom('user').select('password').where('id', '=', id).executeTakeFirst()
    );
    return found.map((row) => row?.password);
  }

  async create(user: CreateUser) {
    const query = await this.write(() =>
      this.db
        .insertInto('user')
        .values({ name: user.name, password: user.password, email: user.email })
        .returning('id')
        .executeTakeFirstOrThrow()
    );
    return query.map(({ id }): User => ({ id, name: user.name }));
  }

  /** `false` when there's no user with this id. */
  async updateEmail(id: number, { email, isPublic }: EmailSetting) {
    const updated = await this.write(
      () =>
        this.db
          .updateTable('user')
          .set({ email, emailIsPublic: isPublic })
          .where('id', '=', id)
          .executeTakeFirst(),
      { unique: ['email'] }
    );
    return updated.map(({ numUpdatedRows }) => numUpdatedRows > 0n);
  }

  /**
   * `false` when there's no user with this id. The user's refresh tokens are deleted with them, by
   * the foreign key.
   */
  async delete(id: number) {
    const deleted = await this.run(() =>
      this.db.deleteFrom('user').where('id', '=', id).executeTakeFirst()
    );
    return deleted.map(({ numDeletedRows }) => numDeletedRows > 0n);
  }
}

export const userRepo = new UserRepo();
