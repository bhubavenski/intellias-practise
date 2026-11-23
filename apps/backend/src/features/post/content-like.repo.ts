import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';

export function createContentLikeRepo(db: Kysely<DB>) {
  const { run, write } = createRepoHelpers('content_like_xref');

  return {
    /** Liking again changes nothing. */
    like(userId: number, contentId: number) {
      return write(async () => {
        await db
          .insertInto('content_like_xref')
          .values({ userId, contentId })
          .onConflict((conflict) => conflict.columns(['userId', 'contentId']).doNothing())
          .execute();
      });
    },

    /** Removing a like that isn't there changes nothing. */
    unlike(userId: number, contentId: number) {
      return run(async () => {
        await db
          .deleteFrom('content_like_xref')
          .where('userId', '=', userId)
          .where('contentId', '=', contentId)
          .execute();
      });
    },
  };
}
