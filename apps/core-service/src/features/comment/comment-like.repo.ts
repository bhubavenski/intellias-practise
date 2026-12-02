import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { COMMENT_NOT_FOUND } from './comment.errors.ts';

export function createCommentLikeRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('comment_like_xref');

  return {
    /** Liking again changes nothing. */
    like(userId: number, commentId: number) {
      return run(
        async () => {
          await db
            .insertInto('comment_like_xref')
            .values({ userId, commentId })
            .onConflict((conflict) => conflict.columns(['userId', 'commentId']).doNothing())
            .execute();
        },
        { errorHandlers: mapLikeErrors() }
      );
    },

    /** Removing a like that isn't there changes nothing. */
    unlike(userId: number, commentId: number) {
      return run(
        async () => {
          await db
            .deleteFrom('comment_like_xref')
            .where('userId', '=', userId)
            .where('commentId', '=', commentId)
            .execute();
        },
        { errorHandlers: {} }
      );
    },
  };
}

function mapLikeErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        // The user was deleted after their token was issued.
        case 'userId':
          return USER_NOT_FOUND;
        // The comment was deleted after it was read.
        case 'commentId':
          return COMMENT_NOT_FOUND;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'comment_like_xref'>;
}
