import { beforeEach, describe, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import type { Tag } from '../../tag/index.ts';
import { interestRepo, tagRepo, userRepo } from '../../../../test/repos.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';

let userId: number;
let law: Tag;
let ethics: Tag;

beforeEach(async () => {
  userId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
  [law, ethics] = (await tagRepo.findOrCreateByNames(['Law', 'Ethics']))._unsafeUnwrap() as [
    Tag,
    Tag,
  ];
});

async function interestsOf(id: number) {
  return (await interestRepo.findByUser(id))._unsafeUnwrap();
}

describe('replaceForUser, then findByUser', () => {
  test('stores the interests and returns them in their order', async () => {
    await interestRepo.replaceForUser(userId, [ethics.id, law.id]);

    expect(await interestsOf(userId)).toEqual([ethics, law]);
  });

  test('replaces the old interests', async () => {
    await interestRepo.replaceForUser(userId, [law.id, ethics.id]);

    await interestRepo.replaceForUser(userId, [ethics.id]);

    expect(await interestsOf(userId)).toEqual([ethics]);
  });

  test('returns USER_NOT_FOUND for a user that does not exist', async () => {
    const result = await interestRepo.replaceForUser(userId + 1, [law.id]);

    expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
  });

  test('throws for a tag that does not exist, and keeps the old interests', async () => {
    await interestRepo.replaceForUser(userId, [law.id]);

    await expect(
      interestRepo.replaceForUser(userId, [ethics.id, ethics.id + 100])
    ).rejects.toThrow('[FOREIGN_KEY_VIOLATION on tagId]');

    expect(await interestsOf(userId)).toEqual([law]);
  });
});

test("deleting a user deletes the user's interests, and keeps the tags", async () => {
  await interestRepo.replaceForUser(userId, [law.id]);

  await userRepo.delete(userId);

  expect(await interestsOf(userId)).toEqual([]);
  expect((await tagRepo.search('law', 10))._unsafeUnwrap()).toEqual([law]);
});
