import { transaction } from '@library-community/service-lib';
import type { Kysely, Transaction } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import type { Tag } from '../tag/index.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';

export function createInterestRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user_tag_xref');

  return {
    findByUser(userId: number) {
      return run(
        () =>
          db
            .selectFrom('user_tag_xref')
            .innerJoin('tag', 'tag.id', 'user_tag_xref.tagId')
            .select(['tag.id', 'tag.name'])
            .where('user_tag_xref.userId', '=', userId)
            .orderBy('user_tag_xref.position')
            .execute(),
        { errorHandlers: {} }
      );
    },

    /** In one transaction, so that a failed insert keeps the user's old interests. */
    replaceForUser(userId: number, tagIds: number[]) {
      return transaction(db, (trx) => deleteAndInsert(trx, userId, tagIds));
    },
  };

  function deleteAndInsert(trx: Transaction<DB>, userId: number, tagIds: number[]) {
    const rows = tagIds.map((tagId, position) => ({ userId, tagId, position }));

    return run(
      async () => {
        await trx.deleteFrom('user_tag_xref').where('userId', '=', userId).execute();
        if (rows.length > 0) await trx.insertInto('user_tag_xref').values(rows).execute();
      },
      { errorHandlers: mapReplaceErrors() }
    );
  }
}

function mapReplaceErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        // The user was deleted after the check.
        case 'userId':
          return USER_NOT_FOUND;
        // Nothing deletes tags.
        case 'tagId':
          return undefined;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'user_tag_xref'>;
}
