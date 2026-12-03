import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { POST_NOT_FOUND } from './post.errors.ts';

export function createContentLikeRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('content_like_xref');

  return {
    /** Liking again changes nothing. */
    like(userId: number, contentId: number) {
      return run(
        async () => {
          await db
            .insertInto('content_like_xref')
            .values({ userId, contentId })
            .onConflict((conflict) => conflict.columns(['userId', 'contentId']).doNothing())
            .execute();
        },
        { errorHandlers: mapLikeErrors() }
      );
    },

    /** Removing a like that isn't there changes nothing. */
    unlike(userId: number, contentId: number) {
      return run(
        async () => {
          await db
            .deleteFrom('content_like_xref')
            .where('userId', '=', userId)
            .where('contentId', '=', contentId)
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
        // The post was deleted after it was read.
        case 'contentId':
          return POST_NOT_FOUND;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'content_like_xref'>;
}
