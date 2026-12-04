import { beforeEach, describe, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import type { SocialLinks } from '../profile.schemas.ts';
import { socialLinkRepo, userRepo } from '../../../../test/repos.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';

const links: SocialLinks = {
  linkedin: 'https://www.linkedin.com/in/ivan-petrov',
  x: 'https://x.com/ivan_petrov',
};

let userId: number;

beforeEach(async () => {
  userId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
});

describe('findByUser', () => {
  test('returns null for each link of a user without links', async () => {
    const result = await socialLinkRepo.findByUser(userId);

    expect(result._unsafeUnwrap()).toEqual({ linkedin: null, x: null });
  });

  test("returns only this user's links", async () => {
    const other = (await userRepo.create(makeNewUser('maria')))._unsafeUnwrap();
    await socialLinkRepo.replaceForUser(other.id, links);

    const result = await socialLinkRepo.findByUser(userId);

    expect(result._unsafeUnwrap()).toEqual({ linkedin: null, x: null });
  });
});

describe('replaceForUser', () => {
  test('stores the links', async () => {
    await socialLinkRepo.replaceForUser(userId, links);

    expect((await socialLinkRepo.findByUser(userId))._unsafeUnwrap()).toEqual(links);
  });

  test('replaces the old links, and deletes the one that is null', async () => {
    await socialLinkRepo.replaceForUser(userId, links);

    await socialLinkRepo.replaceForUser(userId, {
      linkedin: 'https://www.linkedin.com/in/ivan',
      x: null,
    });

    expect((await socialLinkRepo.findByUser(userId))._unsafeUnwrap()).toEqual({
      linkedin: 'https://www.linkedin.com/in/ivan',
      x: null,
    });
  });

  test('deletes every link when both are null', async () => {
    await socialLinkRepo.replaceForUser(userId, links);

    await socialLinkRepo.replaceForUser(userId, { linkedin: null, x: null });

    expect((await socialLinkRepo.findByUser(userId))._unsafeUnwrap()).toEqual({
      linkedin: null,
      x: null,
    });
  });

  test('returns USER_NOT_FOUND for a user that does not exist', async () => {
    const result = await socialLinkRepo.replaceForUser(userId + 1, links);

    expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
  });

  test('keeps the old links when the new ones fail to insert', async () => {
    await socialLinkRepo.replaceForUser(userId, links);
    const withUnknownPlatform = { ...links, mastodon: 'https://mastodon.social/@ivan' };

    await expect(
      socialLinkRepo.replaceForUser(userId, withUnknownPlatform as SocialLinks)
    ).rejects.toThrow();

    expect((await socialLinkRepo.findByUser(userId))._unsafeUnwrap()).toEqual(links);
  });
});

test("deleting a user deletes the user's links", async () => {
  await socialLinkRepo.replaceForUser(userId, links);

  await userRepo.delete(userId);

  expect((await socialLinkRepo.findByUser(userId))._unsafeUnwrap()).toEqual({
    linkedin: null,
    x: null,
  });
});
