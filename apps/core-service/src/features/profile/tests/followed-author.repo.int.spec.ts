import { beforeEach, describe, expect, test } from 'vitest';
import { insertAuthors } from '../../../../test/authors.ts';
import { makeNewUser } from '../../../../test/users.ts';
import type { Author } from '../../author/index.ts';
import { followedAuthorRepo, userRepo } from '../../../../test/repos.ts';
import { db } from '../../../db/db.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';
import { UNKNOWN_AUTHOR } from '../profile.errors.ts';

let userId: number;
let martin: Author;
let beck: Author;

beforeEach(async () => {
  userId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
  [martin, beck] = (await insertAuthors(['Robert C. Martin', 'Kent Beck'])) as [Author, Author];
});

async function followedBy(id: number) {
  return (await followedAuthorRepo.findByUser(id))._unsafeUnwrap();
}

describe('replaceForUser, then findByUser', () => {
  test('stores the followed authors and returns them in their order', async () => {
    await followedAuthorRepo.replaceForUser(userId, [beck.id, martin.id]);

    expect(await followedBy(userId)).toEqual([beck, martin]);
  });

  test('replaces the authors the user followed', async () => {
    await followedAuthorRepo.replaceForUser(userId, [martin.id, beck.id]);

    await followedAuthorRepo.replaceForUser(userId, [beck.id]);

    expect(await followedBy(userId)).toEqual([beck]);
  });

  test('returns USER_NOT_FOUND for a user that does not exist', async () => {
    const result = await followedAuthorRepo.replaceForUser(userId + 1, [martin.id]);

    expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
  });

  test('returns UNKNOWN_AUTHOR, and keeps the old authors, for an id that is no author’s', async () => {
    await followedAuthorRepo.replaceForUser(userId, [martin.id]);

    const result = await followedAuthorRepo.replaceForUser(userId, [beck.id, beck.id + 100]);

    expect(result._unsafeUnwrapErr()).toEqual(UNKNOWN_AUTHOR);
    expect(await followedBy(userId)).toEqual([martin]);
  });
});

test("deleting a user deletes the authors they followed from their profile, and keeps the copy of the authors", async () => {
  await followedAuthorRepo.replaceForUser(userId, [martin.id]);

  await userRepo.delete(userId);

  expect(await followedBy(userId)).toEqual([]);
  expect(await db.selectFrom('author').selectAll().execute()).toEqual([martin, beck]);
});
