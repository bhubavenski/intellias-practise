import { sql } from 'kysely';
import { BaseRepo } from '../../lib/repo/index.ts';
import type { FollowCounts } from './profile.schemas.ts';

class UserFollowRepo extends BaseRepo<'user_follow_xref'> {
  constructor() {
    super('user_follow_xref');
  }

  /** Following again changes nothing. */
  follow(followerId: number, followedId: number) {
    return this.write(async () => {
      await this.db
        .insertInto('user_follow_xref')
        .values({ followerId, followedId })
        .onConflict((conflict) => conflict.columns(['followerId', 'followedId']).doNothing())
        .execute();
    });
  }

  /** Unfollowing a user who isn't followed changes nothing. */
  unfollow(followerId: number, followedId: number) {
    return this.remove(async () => {
      await this.db
        .deleteFrom('user_follow_xref')
        .where('followerId', '=', followerId)
        .where('followedId', '=', followedId)
        .execute();
    });
  }

  findCounts(userId: number, viewerId: number) {
    return this.read<FollowCounts>(() =>
      this.db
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
        .executeTakeFirstOrThrow()
    );
  }
}

export const userFollowRepo = new UserFollowRepo();
