import { BaseRepo } from '../../lib/repo/index.ts';

class CommentLikeRepo extends BaseRepo<'comment_like_xref'> {
  constructor() {
    super('comment_like_xref');
  }

  /** Liking again changes nothing. */
  like(userId: number, commentId: number) {
    return this.write(async () => {
      await this.db
        .insertInto('comment_like_xref')
        .values({ userId, commentId })
        .onConflict((conflict) => conflict.columns(['userId', 'commentId']).doNothing())
        .execute();
    });
  }

  /** Removing a like that isn't there changes nothing. */
  unlike(userId: number, commentId: number) {
    return this.remove(async () => {
      await this.db
        .deleteFrom('comment_like_xref')
        .where('userId', '=', userId)
        .where('commentId', '=', commentId)
        .execute();
    });
  }
}

export const commentLikeRepo = new CommentLikeRepo();
