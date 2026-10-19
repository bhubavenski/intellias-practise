import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { InvalidRef } from '../../../lib/repo/index.ts';
import type { Account } from '../../user/index.ts';
import { createProfileService, type ProfileDeps, type ProfileService } from '../profile.service.ts';
import type { SocialLinks } from '../profile.schemas.ts';

const user = { id: 1, name: 'ivan' };
const privateAccount: Account = { ...user, email: 'Ivan.Petrov@Example.com', emailIsPublic: false };
const anotherUserId = 2;
const law = { id: 10, name: 'Law' };
const ethics = { id: 11, name: 'Ethics' };
const martin = { id: 20, name: 'Robert C. Martin', openLibraryKey: 'OL1A', topWork: 'Clean Code' };
const beck = { id: 21, name: 'Kent Beck', openLibraryKey: 'OL2A', topWork: null };
const links: SocialLinks = {
  linkedin: 'https://www.linkedin.com/in/ivan-petrov',
  x: null,
};

function invalidUserRef(): InvalidRef<'userId'> {
  return {
    type: 'INVALID_REF',
    entity: 'user_social_link',
    key: 'userId',
    cause: new DatabaseError('insert violates foreign key constraint', 0, 'error'),
  };
}

function invalidAuthorRef(): InvalidRef<'authorId'> {
  return {
    type: 'INVALID_REF',
    entity: 'user_author_xref',
    key: 'authorId',
    cause: new DatabaseError('insert violates foreign key constraint', 0, 'error'),
  };
}

let deps: { [K in keyof ProfileDeps]: Mocked<ProfileDeps[K]> };
let profileService: ProfileService;

beforeEach(() => {
  deps = {
    userService: {
      getUserById: vi.fn(async () => ok(user)),
      getAccount: vi.fn(async () => ok(privateAccount)),
    },
    tagService: { findOrCreateTags: vi.fn(async () => ok([law, ethics])) },
    socialLinkRepo: {
      findByUser: vi.fn(async () => ok(links)),
      replaceForUser: vi.fn(async () => ok(undefined)),
    },
    interestRepo: {
      findByUser: vi.fn(async () => ok([law])),
      replaceForUser: vi.fn(async () => ok(undefined)),
    },
    followedAuthorRepo: {
      findByUser: vi.fn(async () => ok([martin])),
      replaceForUser: vi.fn(async () => ok(undefined)),
    },
  };
  profileService = createProfileService(deps);
});

describe('getProfile', () => {
  test('returns the user as their id and name only, with the sections of their profile', async () => {
    const result = await profileService.getProfile(1, anotherUserId);

    expect(result._unsafeUnwrap()).toEqual({
      user,
      email: null,
      interests: [law],
      followedAuthors: [martin],
      socialLinks: links,
    });
    expect(deps.userService.getAccount).toHaveBeenCalledWith(1);
    expect(deps.interestRepo.findByUser).toHaveBeenCalledWith(1);
    expect(deps.followedAuthorRepo.findByUser).toHaveBeenCalledWith(1);
    expect(deps.socialLinkRepo.findByUser).toHaveBeenCalledWith(1);
  });

  test.each<{ emailIsPublic: boolean; viewerId: number; shown: string | null; when: string }>([
    { emailIsPublic: false, viewerId: anotherUserId, shown: null, when: 'private, to another user' },
    { emailIsPublic: false, viewerId: 1, shown: privateAccount.email, when: 'private, to its owner' },
    { emailIsPublic: true, viewerId: anotherUserId, shown: privateAccount.email, when: 'public' },
  ])('shows the email as $shown when it is $when', async ({ emailIsPublic, viewerId, shown }) => {
    deps.userService.getAccount.mockImplementation(async () => ok({ ...privateAccount, emailIsPublic }));

    const result = await profileService.getProfile(1, viewerId);

    expect(result._unsafeUnwrap().email).toBe(shown);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without reading the sections', async () => {
    deps.userService.getAccount.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await profileService.getProfile(2, 1);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.interestRepo.findByUser).not.toHaveBeenCalled();
    expect(deps.followedAuthorRepo.findByUser).not.toHaveBeenCalled();
    expect(deps.socialLinkRepo.findByUser).not.toHaveBeenCalled();
  });
});

describe('replaceInterests', () => {
  test("replaces the user's interests with the names' tags, in their order, and returns them", async () => {
    const result = await profileService.replaceInterests(1, ['Law', 'Ethics']);

    expect(result._unsafeUnwrap()).toEqual([law, ethics]);
    expect(deps.tagService.findOrCreateTags).toHaveBeenCalledWith(['Law', 'Ethics']);
    expect(deps.interestRepo.replaceForUser).toHaveBeenCalledWith(1, [law.id, ethics.id]);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without creating tags', async () => {
    deps.userService.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await profileService.replaceInterests(2, ['Law']);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.tagService.findOrCreateTags).not.toHaveBeenCalled();
    expect(deps.interestRepo.replaceForUser).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user is deleted after the check', async () => {
    deps.interestRepo.replaceForUser.mockImplementation(async () => err(invalidUserRef()));

    const result = await profileService.replaceInterests(1, ['Law']);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('replaceFollowedAuthors', () => {
  test('replaces the authors the user follows, merging repeated ids, and returns them as stored', async () => {
    deps.followedAuthorRepo.findByUser.mockImplementation(async () => ok([beck, martin]));

    const result = await profileService.replaceFollowedAuthors(1, [beck.id, martin.id, beck.id]);

    expect(result._unsafeUnwrap()).toEqual([beck, martin]);
    expect(deps.followedAuthorRepo.replaceForUser).toHaveBeenCalledWith(1, [beck.id, martin.id]);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without writing', async () => {
    deps.userService.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await profileService.replaceFollowedAuthors(2, [martin.id]);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.followedAuthorRepo.replaceForUser).not.toHaveBeenCalled();
  });

  test("returns UNKNOWN_AUTHOR for an id that is no author's", async () => {
    deps.followedAuthorRepo.replaceForUser.mockImplementation(async () => err(invalidAuthorRef()));

    const result = await profileService.replaceFollowedAuthors(1, [martin.id, 999]);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_AUTHOR' });
  });

  test('returns USER_NOT_FOUND when the user is deleted after the check', async () => {
    deps.followedAuthorRepo.replaceForUser.mockImplementation(async () => err(invalidUserRef()));

    const result = await profileService.replaceFollowedAuthors(1, [martin.id]);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('replaceSocialLinks', () => {
  test("replaces the user's links and returns them", async () => {
    const result = await profileService.replaceSocialLinks(1, links);

    expect(result._unsafeUnwrap()).toEqual(links);
    expect(deps.socialLinkRepo.replaceForUser).toHaveBeenCalledWith(1, links);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without writing', async () => {
    deps.userService.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await profileService.replaceSocialLinks(2, { linkedin: null, x: null });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.socialLinkRepo.replaceForUser).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user is deleted after the check', async () => {
    deps.socialLinkRepo.replaceForUser.mockImplementation(async () => err(invalidUserRef()));

    const result = await profileService.replaceSocialLinks(1, links);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});
