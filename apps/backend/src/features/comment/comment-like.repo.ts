import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';

export function createCommentLikeRepo(db: Kysely<DB>) {
  const { run, write } = createRepoHelpers('comment_like_xref');

  return {
    /** Liking again changes nothing. */
    like(userId: number, commentId: number) {
      return write(async () => {
        await db
          .insertInto('comment_like_xref')
          .values({ userId, commentId })
          .onConflict((conflict) => conflict.columns(['userId', 'commentId']).doNothing())
          .execute();
      });
    },

    /** Removing a like that isn't there changes nothing. */
    unlike(userId: number, commentId: number) {
      return run(async () => {
        await db
          .deleteFrom('comment_like_xref')
          .where('userId', '=', userId)
          .where('commentId', '=', commentId)
          .execute();
      });
    },
  };
}
