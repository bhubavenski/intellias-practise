import { transaction } from '@library-community/service-lib';
import type { Kysely } from 'kysely';
import { err, ok, safeTry, type Result } from 'neverthrow';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { imageFromJoin } from '../image/index.ts';
import { createOutboxRepo } from '../outbox/outbox.repo.ts';
import { EMAIL_TAKEN, NAME_TAKEN, type EmailTaken, type NameTaken } from './user.errors.ts';
import type {
  Account,
  CreateUser,
  EmailSetting,
  User,
  UserWithPasswordHash,
} from './user.schemas.ts';

export function createUserRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user');

  return {
    findByName(name: string) {
      return run(
        () =>
          db
            .selectFrom('user')
            .select(['id', 'name', 'password'])
            .where('name', '=', name)
            .executeTakeFirst(),
        { errorHandlers: {} }
      );
    },

    findById(id: number) {
      return run(
        () =>
          db.selectFrom('user').select(['id', 'name']).where('id', '=', id).executeTakeFirst(),
        { errorHandlers: {} }
      );
    },

    findAccountById(id: number) {
      return run(
        async () => {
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
        },
        { errorHandlers: {} }
      );
    },

    async findPasswordHashById(id: number) {
      const found = await run(
        () =>
          db.selectFrom('user').select('password').where('id', '=', id).executeTakeFirst(),
        { errorHandlers: {} }
      );
      return found.map((row) => row?.password);
    },

    /**
     * Doesn't work in a transaction: after a taken email it looks the name up, and Postgres
     * refuses every query in a transaction that a failed insert has aborted.
     */
    async create(user: CreateUser): Promise<Result<User, NameTaken | EmailTaken>> {
      const created = await run(
        () =>
          db
            .insertInto('user')
            .values({ name: user.name, password: user.password, email: user.email })
            .returning('id')
            .executeTakeFirstOrThrow(),
        { errorHandlers: mapCreateErrors() }
      );
      if (created.isOk()) return ok({ id: created.value.id, name: user.name });

      // Postgres reports one of the unique keys a row violates, in an order it doesn't promise, so
      // the name is looked up when it reports the email.
      const isNameTakenToo =
        created.error.type === 'EMAIL_TAKEN' && (await isNameTaken(user.name));
      return err(isNameTakenToo ? NAME_TAKEN : created.error);
    },

    /** `false` when there's no user with this id. */
    async updateEmail(id: number, { email, isPublic }: EmailSetting) {
      const updated = await run(
        () =>
          db
            .updateTable('user')
            .set({ email, emailIsPublic: isPublic })
            .where('id', '=', id)
            .executeTakeFirst(),
        { errorHandlers: mapUpdateEmailErrors() }
      );
      return updated.map(({ numUpdatedRows }) => numUpdatedRows > 0n);
    },

    /**
     * `false` when there's no user with this id. The user's content goes first, in the same
     * transaction: deleting the user would delete their images before their posts, and a post's
     * cover can't be deleted while the post shows it. The refresh tokens go with the user, by the
     * foreign key. The `user.deleted` event is written in the same transaction, so that the other
     * services hear of every deletion, and only of the ones that committed.
     */
    delete(userId: number) {
      return transaction(db, async (trx) =>
        safeTry(async function* () {
          const isDeleted = yield* await run(
            async () => {
              await trx.deleteFrom('content').where('authorId', '=', userId).execute();
              const deleted = await trx
                .deleteFrom('user')
                .where('id', '=', userId)
                .executeTakeFirst();
              return deleted.numDeletedRows > 0n;
            },
            { debugLabel: 'delete', errorHandlers: {} }
          );
          if (isDeleted) {
            yield* await createOutboxRepo(trx).add({ type: 'user.deleted', payload: { userId } });
          }
          return ok(isDeleted);
        })
      );
    },
  };

  async function isNameTaken(name: string) {
    const found = await run(
      () =>
        db.selectFrom('user').select('id').where('name', '=', name).executeTakeFirst(),
      { errorHandlers: {} }
    );
    return found.map((row) => row !== undefined).unwrapOr(false);
  }
}

function mapCreateErrors() {
  return {
    DUPLICATE_KEY: (violation) => {
      switch (violation.column) {
        case 'name':
          return NAME_TAKEN;
        case 'email':
          return EMAIL_TAKEN;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled unique key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'user'>;
}

function mapUpdateEmailErrors() {
  return {
    DUPLICATE_KEY: (violation) => {
      switch (violation.column) {
        case 'email':
          return EMAIL_TAKEN;
        case 'name':
          return undefined;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled unique key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'user'>;
}
