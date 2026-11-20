import { beforeEach, describe, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { tagRepo, type Tag } from '../../tag/index.ts';
import { userRepo } from '../../user/index.ts';
import { interestRepo } from '../interest.repo.ts';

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

  test('returns INVALID_REF on userId for a user that does not exist', async () => {
    const result = await interestRepo.replaceForUser(userId + 1, [law.id]);

    expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'INVALID_REF', key: 'userId' });
  });

  test('keeps the old interests when the new ones fail to insert', async () => {
    await interestRepo.replaceForUser(userId, [law.id]);

    const result = await interestRepo.replaceForUser(userId, [ethics.id, ethics.id + 100]);

    expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'INVALID_REF', key: 'tagId' });
    expect(await interestsOf(userId)).toEqual([law]);
  });
});

test("deleting a user deletes the user's interests, and keeps the tags", async () => {
  await interestRepo.replaceForUser(userId, [law.id]);

  await userRepo.delete(userId);

  expect(await interestsOf(userId)).toEqual([]);
  expect((await tagRepo.search('law', 10))._unsafeUnwrap()).toEqual([law]);
});
