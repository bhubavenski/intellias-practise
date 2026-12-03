import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { UserWithAvatar } from './user.schemas.ts';

/** The copy of core-service's users who reviewed a book. */
export function createUserRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user');

  return {
    /** Whether the copy has the user. */
    has(userId: number) {
      return run(
        async () => {
          const row = await db
            .selectFrom('user')
            .select('id')
            .where('id', '=', userId)
            .executeTakeFirst();
          return row !== undefined;
        },
        { errorHandlers: {} }
      );
    },

    /** Adds the users that the copy doesn't have, and updates the others. */
    save(users: UserWithAvatar[]) {
      return run(
        async () => {
          if (users.length === 0) return;

          await db
            .insertInto('user')
            .values(users.map((user) => ({ id: user.id, ...toColumns(user) })))
            .onConflict((conflict) =>
              conflict.column('id').doUpdateSet((eb) => ({
                name: eb.ref('excluded.name'),
                avatarImageId: eb.ref('excluded.avatarImageId'),
                avatarWidth: eb.ref('excluded.avatarWidth'),
                avatarHeight: eb.ref('excluded.avatarHeight'),
              }))
            )
            .execute();
        },
        { errorHandlers: {} }
      );
    },

    /** Updates the user when the copy has them, and adds no one. */
    updateIfCopied(user: UserWithAvatar) {
      return run(
        async () => {
          await db.updateTable('user').set(toColumns(user)).where('id', '=', user.id).execute();
        },
        { errorHandlers: {} }
      );
    },

    /** Deletes the user and, through the foreign key, their reviews. */
    delete(userId: number) {
      return run(
        async () => {
          await db.deleteFrom('user').where('id', '=', userId).execute();
        },
        { errorHandlers: {} }
      );
    },
  };
}

function toColumns(user: UserWithAvatar) {
  return {
    name: user.name,
    avatarImageId: user.avatar?.id ?? null,
    avatarWidth: user.avatar?.width ?? null,
    avatarHeight: user.avatar?.height ?? null,
  };
}
