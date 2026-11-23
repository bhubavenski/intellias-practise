import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, transaction } from '../../lib/repo/index.ts';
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
     * `false` when there's no user with this id. The user's content goes first, in the same
     * transaction: deleting the user would delete their images before their posts, and a post's
     * cover can't be deleted while the post shows it. The refresh tokens go with the user, by the
     * foreign key.
     */
    delete(userId: number) {
      return transaction(db, (trx) =>
        run(
          async () => {
            await trx.deleteFrom('content').where('authorId', '=', userId).execute();
            const deleted = await trx
              .deleteFrom('user')
              .where('id', '=', userId)
              .executeTakeFirst();
            return deleted.numDeletedRows > 0n;
          },
          { debugLabel: 'delete' }
        )
      );
    },
  };
}
