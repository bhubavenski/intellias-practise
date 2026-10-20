import { beforeEach, describe, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { userRepo } from '../../user/index.ts';
import { userFollowRepo } from '../user-follow.repo.ts';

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

  test('returns INVALID_REF on followedId for an id that is no user’s', async () => {
    const result = await userFollowRepo.follow(ivanId, petarId + 1);

    expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'INVALID_REF', key: 'followedId' });
  });

  test('throws for a user who follows themself, which the table does not allow', async () => {
    await expect(userFollowRepo.follow(ivanId, ivanId)).rejects.toThrow();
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
