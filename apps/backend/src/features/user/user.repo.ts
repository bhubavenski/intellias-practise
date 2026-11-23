import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import { imageFromJoin } from '../image/index.ts';
import type {
  Account,
  CreateUser,
  EmailSetting,
  User,
  UserWithPasswordHash,
} from './user.schemas.ts';

export function createUserRepo(db: Kysely<DB>) {
  const { run, write } = createRepoHelpers('user');

  return {
    findByName(name: string) {
      return run<UserWithPasswordHash | undefined>(() =>
        db
          .selectFrom('user')
          .select(['id', 'name', 'password'])
          .where('name', '=', name)
          .executeTakeFirst()
      );
    },

    findById(id: number) {
      return run<User | undefined>(() =>
        db.selectFrom('user').select(['id', 'name']).where('id', '=', id).executeTakeFirst()
      );
    },

    findAccountById(id: number) {
      return run<Account | undefined>(async () => {
        const row = await db
          .selectFrom('user')
          .leftJoin('image', 'image.id', 'user.avatarImageId')
          .select([
            'user.id',
            'user.name',
            'user.email',
            'user.emailIsPublic',
            'image.id as avatarId',
            'image.width as avatarWidth',
            'image.height as avatarHeight',
          ])
          .where('user.id', '=', id)
          .executeTakeFirst();
        if (row === undefined) return undefined;

        const { avatarId, avatarWidth, avatarHeight, ...account } = row;
        return { ...account, avatar: imageFromJoin(avatarId, avatarWidth, avatarHeight) };
      });
    },

    async findPasswordHashById(id: number) {
      const found = await run(() =>
        db.selectFrom('user').select('password').where('id', '=', id).executeTakeFirst()
      );
      return found.map((row) => row?.password);
    },

    async create(user: CreateUser) {
      const query = await write(
        () =>
          db
            .insertInto('user')
            .values({ name: user.name, password: user.password, email: user.email })
            .returning('id')
            .executeTakeFirstOrThrow(),
        { references: [] }
      );
      return query.map(({ id }): User => ({ id, name: user.name }));
    },

    /** `false` when there's no user with this id. */
    async updateEmail(id: number, { email, isPublic }: EmailSetting) {
      const updated = await write(
        () =>
          db
            .updateTable('user')
            .set({ email, emailIsPublic: isPublic })
            .where('id', '=', id)
            .executeTakeFirst(),
        { unique: ['email'], references: [] }
      );
      return updated.map(({ numUpdatedRows }) => numUpdatedRows > 0n);
    },

    /**
     * `false` when there's no user with this id. The user's refresh tokens are deleted with them,
     * by the foreign key.
     */
    async delete(id: number) {
      const deleted = await run(() =>
        db.deleteFrom('user').where('id', '=', id).executeTakeFirst()
      );
      return deleted.map(({ numDeletedRows }) => numDeletedRows > 0n);
    },
  };
}
