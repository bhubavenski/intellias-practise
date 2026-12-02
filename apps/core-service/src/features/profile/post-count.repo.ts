import { sql, type Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { PostCounts } from './profile.schemas.ts';

/** For a query that selects from `user`. */
export const POST_COUNT = sql<number>`(select count(*)::int from content c join post p on p."contentId" = c.id where c."authorId" = "user".id and c.visibility = 'public' and not p."isRepost")`;

/** For a query that selects from `user`. */
export const LIKE_COUNT = sql<number>`(select count(*)::int from content_like_xref l join content c on c.id = l."contentId" join post p on p."contentId" = c.id where c."authorId" = "user".id and c.visibility = 'public' and not p."isRepost")`;

export function createPostCountRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user');

  return {
    /** `undefined` when there's no user with this id. */
    findByUser(userId: number) {
      return run(
        () =>
          db
            .selectFrom('user')
            .select([POST_COUNT.as('postCount'), LIKE_COUNT.as('likeCount')])
            .where('id', '=', userId)
            .executeTakeFirst(),
        { errorHandlers: {} }
      );
    },
  };
}
