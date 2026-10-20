import { beforeEach, describe, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import { userRepo } from '../../user/index.ts';
import { bioRepo } from '../bio.repo.ts';

const bio = 'I read about software design, and review the books that changed how I write code.';

let userId: number;

beforeEach(async () => {
  userId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
});

describe('findByUser', () => {
  test('returns an empty bio for a new user', async () => {
    const result = await bioRepo.findByUser(userId);

    expect(result._unsafeUnwrap()).toBe('');
  });

  test('returns undefined for a user that does not exist', async () => {
    const result = await bioRepo.findByUser(userId + 1);

    expect(result._unsafeUnwrap()).toBeUndefined();
  });
});

describe('replaceForUser', () => {
  test("stores the bio and returns true, leaving the other users' bios", async () => {
    const other = (await userRepo.create(makeNewUser('maria')))._unsafeUnwrap();

    const result = await bioRepo.replaceForUser(userId, bio);

    expect(result._unsafeUnwrap()).toBe(true);
    expect((await bioRepo.findByUser(userId))._unsafeUnwrap()).toBe(bio);
    expect((await bioRepo.findByUser(other.id))._unsafeUnwrap()).toBe('');
  });

  test('returns false for a user that does not exist', async () => {
    const result = await bioRepo.replaceForUser(userId + 1, bio);

    expect(result._unsafeUnwrap()).toBe(false);
  });
});

test('the database rejects a bio of 401 characters', async () => {
  await expect(
    db.updateTable('user').set({ bio: 'a'.repeat(401) }).where('id', '=', userId).execute()
  ).rejects.toThrow(/user_bio_length_check/);
});
