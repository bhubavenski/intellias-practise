import { transaction } from '@library-community/service-lib';
import type { Kysely, Transaction } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import type { Author } from '../author/index.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { UNKNOWN_AUTHOR } from './profile.errors.ts';

export function createFollowedAuthorRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user_author_xref');

  return {
    findByUser(userId: number) {
      return run(
        () =>
          db
            .selectFrom('user_author_xref')
            .innerJoin('author', 'author.id', 'user_author_xref.authorId')
            .select(['author.id', 'author.name', 'author.openLibraryKey', 'author.topWork'])
            .where('user_author_xref.userId', '=', userId)
            .orderBy('user_author_xref.position')
            .execute(),
        { errorHandlers: {} }
      );
    },

    /** In one transaction, so that a failed insert keeps the authors the user followed. */
    replaceForUser(userId: number, authorIds: number[]) {
      return transaction(db, (trx) => deleteAndInsert(trx, userId, authorIds));
    },
  };

  function deleteAndInsert(trx: Transaction<DB>, userId: number, authorIds: number[]) {
    const rows = authorIds.map((authorId, position) => ({ userId, authorId, position }));

    return run(
      async () => {
        await trx.deleteFrom('user_author_xref').where('userId', '=', userId).execute();
        if (rows.length > 0) await trx.insertInto('user_author_xref').values(rows).execute();
      },
      { errorHandlers: mapReplaceErrors() }
    );
  }
}

function mapReplaceErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        case 'authorId':
          return UNKNOWN_AUTHOR;
        // The user was deleted after the check.
        case 'userId':
          return USER_NOT_FOUND;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'user_author_xref'>;
}
