import { sql, type Kysely } from 'kysely';
import type { Result } from 'neverthrow';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { imageFromJoin } from '../image/index.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { UNKNOWN_USER } from './profile.errors.ts';
import type { FollowCounts, FollowedUser } from './profile.schemas.ts';

export function createUserFollowRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user_follow_xref');

  return {
    /** Following again changes nothing. */
    follow(followerId: number, followedId: number) {
      return run(
        async () => {
          await db
            .insertInto('user_follow_xref')
            .values({ followerId, followedId })
            .onConflict((conflict) => conflict.columns(['followerId', 'followedId']).doNothing())
            .execute();
        },
        { errorHandlers: mapFollowErrors() }
      );
    },

    /** Unfollowing a user who isn't followed changes nothing. */
    unfollow(followerId: number, followedId: number) {
      return run(
        async () => {
          await db
            .deleteFrom('user_follow_xref')
            .where('followerId', '=', followerId)
            .where('followedId', '=', followedId)
            .execute();
        },
        { errorHandlers: {} }
      );
    },

    /** The one followed last first; of two followed at once, the newer user first. */
    async findFollowed(
      followerId: number,
      limit: number,
      offset: number
    ): Promise<Result<FollowedUser[], never>> {
      const rows = await run(
        () =>
          db
            .selectFrom('user_follow_xref')
            .innerJoin('user', 'user.id', 'user_follow_xref.followedId')
            .leftJoin('image as avatar', 'avatar.id', 'user.avatarImageId')
            .select([
              'user.id',
              'user.name',
              'avatar.id as avatarId',
              'avatar.width as avatarWidth',
              'avatar.height as avatarHeight',
            ])
            .where('user_follow_xref.followerId', '=', followerId)
            .orderBy('user_follow_xref.createdAt', 'desc')
            .orderBy('user_follow_xref.followedId', 'desc')
            .limit(limit)
            .offset(offset)
            .execute(),
        { errorHandlers: {} }
      );

      return rows.map((found) =>
        found.map((row) => ({
          user: { id: row.id, name: row.name },
          avatar: imageFromJoin(row.avatarId, row.avatarWidth, row.avatarHeight),
        }))
      );
    },

    findCounts(userId: number, viewerId: number) {
      return run(
        () =>
          db
            .selectNoFrom([
              sql<number>`(select count(*)::int from user_follow_xref f where f."followedId" = ${userId})`.as(
                'followerCount'
              ),
              sql<number>`(select count(*)::int from user_follow_xref f where f."followerId" = ${userId})`.as(
                'followingCount'
              ),
              sql<boolean>`exists(select 1 from user_follow_xref f where f."followerId" = ${viewerId} and f."followedId" = ${userId})`.as(
                'followedByMe'
              ),
            ])
            .executeTakeFirstOrThrow(),
        { errorHandlers: {} }
      );
    },
  };
}

function mapFollowErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        case 'followedId':
          return UNKNOWN_USER;
        // The signed-in user was deleted after their token was issued.
        case 'followerId':
          return USER_NOT_FOUND;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'user_follow_xref'>;
}
