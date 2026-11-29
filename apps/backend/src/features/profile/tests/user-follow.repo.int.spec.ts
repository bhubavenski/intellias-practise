import { beforeEach, describe, expect, test } from 'vitest';
import { insertImageRow } from '../../../../test/images-db.ts';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import { userFollowRepo, userRepo } from '../../../../test/repos.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';
import { UNKNOWN_USER } from '../profile.errors.ts';

let ivanId: number;
let mariaId: number;
let petarId: number;

async function createUserId(name: string) {
  return (await userRepo.create(makeNewUser(name)))._unsafeUnwrap().id;
}

beforeEach(async () => {
  ivanId = await createUserId('ivan');
  mariaId = await createUserId('maria');
  petarId = await createUserId('petar');
});

async function countsOf(userId: number, viewerId: number) {
  return (await userFollowRepo.findCounts(userId, viewerId))._unsafeUnwrap();
}

describe('follow, then findCounts', () => {
  test("counts the user's followers and the users they follow, and whether the viewer follows them", async () => {
    await userFollowRepo.follow(ivanId, mariaId);
    await userFollowRepo.follow(petarId, mariaId);
    await userFollowRepo.follow(mariaId, ivanId);

    expect(await countsOf(mariaId, ivanId)).toEqual({
      followerCount: 2,
      followingCount: 1,
      followedByMe: true,
    });
  });

  test('keeps one follow when the user follows the same user twice', async () => {
    await userFollowRepo.follow(ivanId, mariaId);

    const result = await userFollowRepo.follow(ivanId, mariaId);

    expect(result.isOk()).toBe(true);
    expect((await countsOf(mariaId, ivanId)).followerCount).toBe(1);
  });

  test('returns UNKNOWN_USER for an id that is no user’s', async () => {
    const result = await userFollowRepo.follow(ivanId, petarId + 1);

    expect(result._unsafeUnwrapErr()).toEqual(UNKNOWN_USER);
  });

  test('returns USER_NOT_FOUND for a follower who does not exist', async () => {
    const result = await userFollowRepo.follow(petarId + 1, ivanId);

    expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
  });

  test('throws for a user who follows themself, which the table does not allow', async () => {
    await expect(userFollowRepo.follow(ivanId, ivanId)).rejects.toThrow();
  });
});

describe('findFollowed', () => {
  async function followAt(followerId: number, followedId: number, createdAt: string) {
    await db
      .insertInto('user_follow_xref')
      .values({ followerId, followedId, createdAt: new Date(createdAt) })
      .execute();
  }

  async function findFollowed(followerId: number, limit = 20, offset = 0) {
    return (await userFollowRepo.findFollowed(followerId, limit, offset))._unsafeUnwrap();
  }

  test('lists the users that the user follows, the one followed last first, with their avatars', async () => {
    const avatar = await insertImageRow(mariaId);
    await db.updateTable('user').set({ avatarImageId: avatar.id }).where('id', '=', mariaId).execute();
    await followAt(ivanId, petarId, '2026-10-20T09:00:00Z');
    await followAt(ivanId, mariaId, '2026-10-21T09:00:00Z');
    await followAt(mariaId, petarId, '2026-10-21T10:00:00Z');

    expect(await findFollowed(ivanId)).toEqual([
      { user: { id: mariaId, name: 'maria' }, avatar: { id: avatar.id, width: 1600, height: 900 } },
      { user: { id: petarId, name: 'petar' }, avatar: null },
    ]);
  });

  test('returns at most `limit` users, after the first `offset`', async () => {
    const stefanId = await createUserId('stefan');
    await followAt(ivanId, mariaId, '2026-10-21T09:00:00Z');
    await followAt(ivanId, petarId, '2026-10-20T09:00:00Z');
    await followAt(ivanId, stefanId, '2026-10-19T09:00:00Z');

    const page = await findFollowed(ivanId, 1, 1);

    expect(page.map(({ user }) => user.name)).toEqual(['petar']);
  });
});

describe('unfollow', () => {
  test('removes the follow, and changes nothing for a user who is not followed', async () => {
    await userFollowRepo.follow(ivanId, mariaId);

    await userFollowRepo.unfollow(ivanId, mariaId);
    const second = await userFollowRepo.unfollow(ivanId, mariaId);

    expect(second.isOk()).toBe(true);
    expect(await countsOf(mariaId, ivanId)).toEqual({
      followerCount: 0,
      followingCount: 0,
      followedByMe: false,
    });
  });
});
