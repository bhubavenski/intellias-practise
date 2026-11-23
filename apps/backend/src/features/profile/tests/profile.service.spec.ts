import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { InvalidRef } from '../../../lib/repo/index.ts';
import type { Account } from '../../user/index.ts';
import { createProfileService, type ProfileDeps, type ProfileService } from '../profile.service.ts';
import type {
  ProfileImageSlot,
  SocialLinks,
  UserListItem,
  UserSearch,
} from '../profile.schemas.ts';

const user = { id: 1, name: 'ivan' };
const privateAccount: Account = {
  ...user,
  email: 'Ivan.Petrov@Example.com',
  emailIsPublic: false,
  avatar: null,
};
const anotherUserId = 2;
const law = { id: 10, name: 'Law' };
const ethics = { id: 11, name: 'Ethics' };
const martin = { id: 20, name: 'Robert C. Martin', openLibraryKey: 'OL1A', topWork: 'Clean Code' };
const beck = { id: 21, name: 'Kent Beck', openLibraryKey: 'OL2A', topWork: null };
const links: SocialLinks = {
  linkedin: 'https://www.linkedin.com/in/ivan-petrov',
  x: null,
};
const bio = 'I read about software design, and review the books that changed how I write code.';
const portrait = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };
const shelfPhoto = { id: '7d3c1e2a-1b4f-4c8e-9a6d-5e2f3b4c5d6e', width: 2048, height: 683 };

function makeListedUser(id: number, name: string): UserListItem {
  return {
    user: { id, name },
    bio: '',
    avatar: null,
    interests: [law],
    followedAuthors: [martin],
    followerCount: 0,
    postCount: 0,
    likeCount: 0,
  };
}

function invalidUserRef(): InvalidRef<'userId'> {
  return {
    type: 'INVALID_REF',
    entity: 'user_social_link',
    key: 'userId',
    cause: new DatabaseError('insert violates foreign key constraint', 0, 'error'),
  };
}

function invalidImageRef(): InvalidRef<'avatarImageId'> {
  return {
    type: 'INVALID_REF',
    entity: 'user',
    key: 'avatarImageId',
    cause: new DatabaseError('update violates foreign key constraint', 0, 'error'),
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

function invalidFollowRef(key: 'followerId' | 'followedId'): InvalidRef<typeof key> {
  return {
    type: 'INVALID_REF',
    entity: 'user_follow_xref',
    key,
    cause: new DatabaseError('insert violates foreign key constraint', 0, 'error'),
  };
}

let deps: { [K in keyof ProfileDeps]: Mocked<ProfileDeps[K]> };
let profileService: ProfileService;

beforeEach(() => {
  deps = {
    userService: {
      getUserBy: vi.fn(async () => ok(user)),
      getAccountBy: vi.fn(async () => ok(privateAccount)),
    },
    tagService: { findOrCreateTags: vi.fn(async () => ok([law, ethics])) },
    imageService: {
      getOwnImageBy: vi.fn(async () => ok(portrait)),
      deleteImage: vi.fn(async () => {}),
    },
    profileImageRepo: {
      findByUser: vi.fn(async () => ok({ avatar: portrait, cover: null })),
      replaceForUser: vi.fn(async () => ok({ replacedImageId: null })),
    },
    bioRepo: {
      findByUser: vi.fn(async () => ok(bio)),
      replaceForUser: vi.fn(async () => ok(true)),
    },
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
    userFollowRepo: {
      follow: vi.fn(async () => ok(undefined)),
      unfollow: vi.fn(async () => ok(undefined)),
      findCounts: vi.fn(async () => ok({ followerCount: 3, followingCount: 5, followedByMe: true })),
      findFollowed: vi.fn(async () => ok([])),
    },
    postCountRepo: { findByUser: vi.fn(async () => ok({ postCount: 8, likeCount: 140 })) },
    userSearchRepo: { search: vi.fn(async () => ok([])) },
  };
  profileService = createProfileService(deps);
});

describe('getProfileBy', () => {
  test('returns the user as their id and name only, with the sections of their profile', async () => {
    const result = await profileService.getProfileBy(1, anotherUserId);

    expect(result._unsafeUnwrap()).toEqual({
      user,
      email: null,
      bio,
      avatar: portrait,
      cover: null,
      interests: [law],
      followedAuthors: [martin],
      socialLinks: links,
      followerCount: 3,
      followingCount: 5,
      followedByMe: true,
      postCount: 8,
      likeCount: 140,
    });
    expect(deps.userService.getAccountBy).toHaveBeenCalledWith(1);
    expect(deps.userFollowRepo.findCounts).toHaveBeenCalledWith(1, anotherUserId);
    expect(deps.postCountRepo.findByUser).toHaveBeenCalledWith(1);
    expect(deps.profileImageRepo.findByUser).toHaveBeenCalledWith(1);
    expect(deps.bioRepo.findByUser).toHaveBeenCalledWith(1);
    expect(deps.interestRepo.findByUser).toHaveBeenCalledWith(1);
    expect(deps.followedAuthorRepo.findByUser).toHaveBeenCalledWith(1);
    expect(deps.socialLinkRepo.findByUser).toHaveBeenCalledWith(1);
  });

  test.each<{ emailIsPublic: boolean; viewerId: number; shown: string | null; when: string }>([
    { emailIsPublic: false, viewerId: anotherUserId, shown: null, when: 'private, to another user' },
    { emailIsPublic: false, viewerId: 1, shown: privateAccount.email, when: 'private, to its owner' },
    { emailIsPublic: true, viewerId: anotherUserId, shown: privateAccount.email, when: 'public' },
  ])('shows the email as $shown when it is $when', async ({ emailIsPublic, viewerId, shown }) => {
    deps.userService.getAccountBy.mockImplementation(async () =>
      ok({ ...privateAccount, emailIsPublic })
    );

    const result = await profileService.getProfileBy(1, viewerId);

    expect(result._unsafeUnwrap().email).toBe(shown);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without reading the sections', async () => {
    deps.userService.getAccountBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await profileService.getProfileBy(2, 1);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.profileImageRepo.findByUser).not.toHaveBeenCalled();
    expect(deps.bioRepo.findByUser).not.toHaveBeenCalled();
    expect(deps.interestRepo.findByUser).not.toHaveBeenCalled();
    expect(deps.followedAuthorRepo.findByUser).not.toHaveBeenCalled();
    expect(deps.socialLinkRepo.findByUser).not.toHaveBeenCalled();
    expect(deps.postCountRepo.findByUser).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user is deleted after their account is read', async () => {
    deps.profileImageRepo.findByUser.mockImplementation(async () => ok(undefined));

    const result = await profileService.getProfileBy(1, anotherUserId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });

  test('returns USER_NOT_FOUND when the user is deleted after their images are read', async () => {
    deps.bioRepo.findByUser.mockImplementation(async () => ok(undefined));

    const result = await profileService.getProfileBy(1, anotherUserId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });

  test('returns USER_NOT_FOUND when the user is deleted before their posts are counted', async () => {
    deps.postCountRepo.findByUser.mockImplementation(async () => ok(undefined));

    const result = await profileService.getProfileBy(1, anotherUserId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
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
    deps.userService.getUserBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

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
    deps.userService.getUserBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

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
    deps.userService.getUserBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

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

describe('replaceBio', () => {
  test("replaces the user's bio and returns it", async () => {
    const result = await profileService.replaceBio(1, bio);

    expect(result._unsafeUnwrap()).toBe(bio);
    expect(deps.bioRepo.replaceForUser).toHaveBeenCalledWith(1, bio);
  });

  test('returns USER_NOT_FOUND for a user that does not exist', async () => {
    deps.bioRepo.replaceForUser.mockImplementation(async () => ok(false));

    const result = await profileService.replaceBio(2, bio);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('replaceProfileImage', () => {
  test.each<ProfileImageSlot>(['avatar', 'cover'])(
    "makes one of the user's images their %s, and returns it",
    async (slot) => {
      const result = await profileService.replaceProfileImage(1, slot, portrait.id);

      expect(result._unsafeUnwrap()).toEqual(portrait);
      expect(deps.imageService.getOwnImageBy).toHaveBeenCalledWith(portrait.id, 1);
      expect(deps.profileImageRepo.replaceForUser).toHaveBeenCalledWith(1, slot, portrait.id);
    }
  );

  test('removes the image for a null id, without looking an image up', async () => {
    const result = await profileService.replaceProfileImage(1, 'avatar', null);

    expect(result._unsafeUnwrap()).toBeNull();
    expect(deps.imageService.getOwnImageBy).not.toHaveBeenCalled();
    expect(deps.profileImageRepo.replaceForUser).toHaveBeenCalledWith(1, 'avatar', null);
  });

  test('deletes the image it replaced', async () => {
    deps.profileImageRepo.replaceForUser.mockImplementation(async () =>
      ok({ replacedImageId: shelfPhoto.id })
    );

    await profileService.replaceProfileImage(1, 'avatar', portrait.id);

    expect(deps.imageService.deleteImage).toHaveBeenCalledExactlyOnceWith(shelfPhoto.id);
  });

  test('keeps the image when the same one is set again', async () => {
    deps.profileImageRepo.replaceForUser.mockImplementation(async () =>
      ok({ replacedImageId: portrait.id })
    );

    await profileService.replaceProfileImage(1, 'avatar', portrait.id);

    expect(deps.imageService.deleteImage).not.toHaveBeenCalled();
  });

  test("returns UNKNOWN_IMAGE for an image that isn't the user's, without writing", async () => {
    deps.imageService.getOwnImageBy.mockImplementation(async () => err({ type: 'UNKNOWN_IMAGE' }));

    const result = await profileService.replaceProfileImage(1, 'avatar', shelfPhoto.id);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_IMAGE' });
    expect(deps.profileImageRepo.replaceForUser).not.toHaveBeenCalled();
  });

  test('returns UNKNOWN_IMAGE when the image is deleted after the check', async () => {
    deps.profileImageRepo.replaceForUser.mockImplementation(async () => err(invalidImageRef()));

    const result = await profileService.replaceProfileImage(1, 'avatar', portrait.id);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_IMAGE' });
    expect(deps.imageService.deleteImage).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without writing', async () => {
    deps.userService.getUserBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await profileService.replaceProfileImage(2, 'avatar', portrait.id);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.profileImageRepo.replaceForUser).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user is deleted after the check', async () => {
    deps.profileImageRepo.replaceForUser.mockImplementation(async () => ok(undefined));

    const result = await profileService.replaceProfileImage(1, 'avatar', null);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('followUser', () => {
  test('stores that the user follows the other user', async () => {
    const result = await profileService.followUser(1, anotherUserId);

    expect(result.isOk()).toBe(true);
    expect(deps.userFollowRepo.follow).toHaveBeenCalledExactlyOnceWith(1, anotherUserId);
  });

  test('returns CANNOT_FOLLOW_YOURSELF for the user’s own id, without writing', async () => {
    const result = await profileService.followUser(1, 1);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'CANNOT_FOLLOW_YOURSELF' });
    expect(deps.userFollowRepo.follow).not.toHaveBeenCalled();
  });

  test('returns UNKNOWN_USER for an id that is no user’s', async () => {
    deps.userFollowRepo.follow.mockImplementation(async () => err(invalidFollowRef('followedId')));

    const result = await profileService.followUser(1, 999);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_USER' });
  });

  test('returns USER_NOT_FOUND when the signed-in user was deleted after their token was issued', async () => {
    deps.userFollowRepo.follow.mockImplementation(async () => err(invalidFollowRef('followerId')));

    const result = await profileService.followUser(1, anotherUserId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('unfollowUser', () => {
  test('removes that the user follows the other user', async () => {
    const result = await profileService.unfollowUser(1, anotherUserId);

    expect(result.isOk()).toBe(true);
    expect(deps.userFollowRepo.unfollow).toHaveBeenCalledExactlyOnceWith(1, anotherUserId);
  });

  test('returns UNKNOWN_USER for an id that is no user’s, without writing', async () => {
    deps.userService.getUserBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await profileService.unfollowUser(1, 999);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_USER' });
    expect(deps.userService.getUserBy).toHaveBeenCalledWith(999);
    expect(deps.userFollowRepo.unfollow).not.toHaveBeenCalled();
  });
});

describe('getFollowedUsersBy', () => {
  const maria = { user: { id: 2, name: 'maria' }, avatar: null };
  const petar = { user: { id: 3, name: 'petar' }, avatar: null };
  const stefan = { user: { id: 4, name: 'stefan' }, avatar: null };

  test('asks for one user more than the page, and gives the offset of the next page', async () => {
    deps.userFollowRepo.findFollowed.mockResolvedValue(ok([maria, petar, stefan]));

    const result = await profileService.getFollowedUsersBy(1, { offset: 20, limit: 2 });

    expect(result._unsafeUnwrap()).toEqual({ users: [maria, petar], nextOffset: 22 });
    expect(deps.userFollowRepo.findFollowed).toHaveBeenCalledExactlyOnceWith(1, 3, 20);
  });

  test('returns a null nextOffset on the last page', async () => {
    deps.userFollowRepo.findFollowed.mockResolvedValue(ok([maria]));

    const result = await profileService.getFollowedUsersBy(1, { offset: 0, limit: 2 });

    expect(result._unsafeUnwrap()).toEqual({ users: [maria], nextOffset: null });
  });
});

describe('getUsersBy', () => {
  const search: UserSearch = { query: 'mar', tagIds: [law.id], authorKeys: [], match: 'exact' };
  const maria = makeListedUser(2, 'maria');
  const marko = makeListedUser(3, 'marko');
  const martina = makeListedUser(4, 'martina');

  test('returns the page and the offset of the next one when more users match', async () => {
    deps.userSearchRepo.search.mockResolvedValue(ok([maria, marko, martina]));

    const result = await profileService.getUsersBy(1, { search, offset: 20, limit: 2 });

    expect(result._unsafeUnwrap()).toEqual({ users: [maria, marko], nextOffset: 22 });
    expect(deps.userSearchRepo.search).toHaveBeenCalledExactlyOnceWith(1, search, 3, 20);
  });

  test('returns a null nextOffset on the last page', async () => {
    deps.userSearchRepo.search.mockResolvedValue(ok([maria, marko]));

    const result = await profileService.getUsersBy(1, { search, offset: 0, limit: 2 });

    expect(result._unsafeUnwrap()).toEqual({ users: [maria, marko], nextOffset: null });
  });
});
