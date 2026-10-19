import { BaseRepo } from '../../lib/repo/index.ts';

class ContentLikeRepo extends BaseRepo<'content_like_xref'> {
  constructor() {
    super('content_like_xref');
  }

  /** Liking again changes nothing. */
  like(userId: number, contentId: number) {
    return this.write(async () => {
      await this.db
        .insertInto('content_like_xref')
        .values({ userId, contentId })
        .onConflict((conflict) => conflict.columns(['userId', 'contentId']).doNothing())
        .execute();
    });
  }

  /** Removing a like that isn't there changes nothing. */
  unlike(userId: number, contentId: number) {
    return this.remove(async () => {
      await this.db
        .deleteFrom('content_like_xref')
        .where('userId', '=', userId)
        .where('contentId', '=', contentId)
        .execute();
    });
  }
}

export const contentLikeRepo = new ContentLikeRepo();
