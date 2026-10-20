import { sql } from 'kysely';
import { BaseRepo } from '../../lib/repo/index.ts';
import type { PostCounts } from './profile.schemas.ts';

/** For a query that selects from `user`. */
export const POST_COUNT = sql<number>`(select count(*)::int from content c join post p on p."contentId" = c.id where c."authorId" = "user".id and c.visibility = 'public' and not p."isRepost")`;

/** For a query that selects from `user`. */
export const LIKE_COUNT = sql<number>`(select count(*)::int from content_like_xref l join content c on c.id = l."contentId" join post p on p."contentId" = c.id where c."authorId" = "user".id and c.visibility = 'public' and not p."isRepost")`;

class PostCountRepo extends BaseRepo<'user'> {
  constructor() {
    super('user');
  }

  /** `undefined` when there's no user with this id. */
  findByUser(userId: number) {
    return this.read<PostCounts | undefined>(() =>
      this.db
        .selectFrom('user')
        .select([POST_COUNT.as('postCount'), LIKE_COUNT.as('likeCount')])
        .where('id', '=', userId)
        .executeTakeFirst()
    );
  }
}

export const postCountRepo = new PostCountRepo();
