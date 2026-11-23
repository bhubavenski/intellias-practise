import type { Kysely, Transaction } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, transaction } from '../../lib/repo/index.ts';
import type { Author } from '../author/index.ts';

export function createFollowedAuthorRepo(db: Kysely<DB>) {
  const { run, write } = createRepoHelpers('user_author_xref');

  return {
    findByUser(userId: number) {
      return run<Author[]>(() =>
        db
          .selectFrom('user_author_xref')
          .innerJoin('author', 'author.id', 'user_author_xref.authorId')
          .select(['author.id', 'author.name', 'author.openLibraryKey', 'author.topWork'])
          .where('user_author_xref.userId', '=', userId)
          .orderBy('user_author_xref.position')
          .execute()
      );
    },

    /** In one transaction, so that a failed insert keeps the authors the user followed. */
    replaceForUser(userId: number, authorIds: number[]) {
      return transaction(db, (trx) => deleteAndInsert(trx, userId, authorIds));
    },
  };

  function deleteAndInsert(trx: Transaction<DB>, userId: number, authorIds: number[]) {
    const rows = authorIds.map((authorId, position) => ({ userId, authorId, position }));

    return write(async () => {
      await trx.deleteFrom('user_author_xref').where('userId', '=', userId).execute();
      if (rows.length > 0) await trx.insertInto('user_author_xref').values(rows).execute();
    });
  }
}
