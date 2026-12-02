import { toOffsetPage } from '@library-community/service-lib';
import { err, ok, safeTry, type Result } from 'neverthrow';
import type { Author } from '../author/index.ts';
import type { ImageServiceUnavailable } from '../image-client/index.ts';
import type { UnknownImage } from '../image/image.errors.ts';
import type { Image, ImageService, OwnedImage } from '../image/index.ts';
import type { Tag, TagService } from '../tag/index.ts';
import type { User, UserService } from '../user/index.ts';
import { USER_NOT_FOUND, type UserNotFound } from '../user/user.errors.ts';
import type { createBioRepo } from './bio.repo.ts';
import type { createFollowedAuthorRepo } from './followed-author.repo.ts';
import type { createInterestRepo } from './interest.repo.ts';
import type { createPostCountRepo } from './post-count.repo.ts';
import type { createProfileImageRepo } from './profile-image.repo.ts';
import {
  CANNOT_FOLLOW_YOURSELF,
  UNKNOWN_USER,
  type CannotFollowYourself,
  type UnknownAuthor,
  type UnknownUser,
} from './profile.errors.ts';
import type {
  FollowedUserList,
  FollowingPage,
  Profile,
  ProfileImageSlot,
  SocialLinks,
  UserList,
  UserLookup,
  UserSearchPage,
  UserWithInterests,
} from './profile.schemas.ts';
import type { createSocialLinkRepo } from './social-link.repo.ts';
import type { createUserFollowRepo } from './user-follow.repo.ts';
import type { createUserSearchRepo } from './user-search.repo.ts';
import type { createUserWithInterestsRepo } from './user-with-interests.repo.ts';

export function createProfileService({
  userService,
  tagService,
  imageService,
  profileImageRepo,
  bioRepo,
  socialLinkRepo,
  interestRepo,
  followedAuthorRepo,
  userFollowRepo,
  postCountRepo,
  userSearchRepo,
  userWithInterestsRepo,
}: ProfileDeps) {
  return {
    /** The email is shown when the user made it public, or to the user themself. */
    async getProfileBy(userId: number, viewerId: number): Promise<Result<Profile, UserNotFound>> {
      return safeTry(async function* () {
        const account = yield* await userService.getAccountBy(userId);
        const images = yield* await profileImageRepo.findByUser(userId);
        // The user was deleted after their account was read.
        if (images === undefined) return err(USER_NOT_FOUND);
        const bio = yield* await bioRepo.findByUser(userId);
        if (bio === undefined) return err(USER_NOT_FOUND);
        const userInterests = yield* await interestRepo.findByUser(userId);
        const authors = yield* await followedAuthorRepo.findByUser(userId);
        const links = yield* await socialLinkRepo.findByUser(userId);
        const followCounts = yield* await userFollowRepo.findCounts(userId, viewerId);
        const postCounts = yield* await postCountRepo.findByUser(userId);
        if (postCounts === undefined) return err(USER_NOT_FOUND);

        const user: User = { id: account.id, name: account.name };
        const showsEmail = account.emailIsPublic || viewerId === userId;
        const email = showsEmail ? account.email : null;

        return ok({
          user,
          email,
          bio,
          avatar: images.avatar,
          cover: images.cover,
          interests: userInterests,
          followedAuthors: authors,
          socialLinks: links,
          ...followCounts,
          ...postCounts,
        });
      });
    },

    async getUsersBy(
      viewerId: number,
      { search, offset, limit }: UserSearchPage
    ): Promise<Result<UserList, never>> {
      return safeTry(async function* () {
        // One more than the page, to tell whether there's a next one.
        const found = yield* await userSearchRepo.search(viewerId, search, limit + 1, offset);
        const page = toOffsetPage(found, offset, limit);

        return ok({ users: page.items, nextOffset: page.nextOffset });
      });
    },

    /** Forwards to userWithInterestsRepo.findBy. */
    async getUsersWithInterestsBy(
      lookup: UserLookup
    ): Promise<Result<UserWithInterests[], never>> {
      return userWithInterestsRepo.findBy(lookup);
    },

    /**
     * Checks the user first, as replaceSocialLinks does, and turns the names into tags, creating
     * the ones that don't exist.
     */
    async replaceInterests(userId: number, names: string[]): Promise<Result<Tag[], UserNotFound>> {
      return safeTry(async function* () {
        yield* await userService.getUserBy(userId);
        const userTags = yield* await tagService.findOrCreateTags(names);

        const tagIds = userTags.map((tag) => tag.id);
        yield* await interestRepo.replaceForUser(userId, tagIds);

        return ok(userTags);
      });
    },

    /**
     * Checks the user first, as replaceSocialLinks does. Ids that repeat are merged into the
     * first.
     */
    async replaceFollowedAuthors(
      userId: number,
      authorIds: number[]
    ): Promise<Result<Author[], UserNotFound | UnknownAuthor>> {
      return safeTry(async function* () {
        yield* await userService.getUserBy(userId);

        yield* await followedAuthorRepo.replaceForUser(userId, [...new Set(authorIds)]);

        return followedAuthorRepo.findByUser(userId);
      });
    },

    /** Following again changes nothing. */
    async followUser(
      followerId: number,
      followedId: number
    ): Promise<Result<void, UnknownUser | CannotFollowYourself | UserNotFound>> {
      if (followerId === followedId) return err(CANNOT_FOLLOW_YOURSELF);

      return userFollowRepo.follow(followerId, followedId);
    },

    async getFollowedUsersBy(
      followerId: number,
      { offset, limit }: FollowingPage
    ): Promise<Result<FollowedUserList, never>> {
      return safeTry(async function* () {
        // One more than the page, to tell whether there's a next one.
        const found = yield* await userFollowRepo.findFollowed(followerId, limit + 1, offset);
        const page = toOffsetPage(found, offset, limit);

        return ok({ users: page.items, nextOffset: page.nextOffset });
      });
    },

    /**
     * Checks the user first, since a delete that removes nothing can't tell a missing user.
     * Unfollowing a user who isn't followed changes nothing.
     */
    async unfollowUser(followerId: number, followedId: number): Promise<Result<void, UnknownUser>> {
      const user = await userService.getUserBy(followedId);
      if (user.isErr()) return err(UNKNOWN_USER);

      await userFollowRepo.unfollow(followerId, followedId);
      return ok(undefined);
    },

    /**
     * Checks the user first: links that are all null insert nothing, so the foreign key wouldn't
     * catch a deleted user.
     */
    async replaceSocialLinks(
      userId: number,
      links: SocialLinks
    ): Promise<Result<SocialLinks, UserNotFound>> {
      return safeTry(async function* () {
        yield* await userService.getUserBy(userId);

        yield* await socialLinkRepo.replaceForUser(userId, links);

        return ok(links);
      });
    },

    async replaceBio(userId: number, bio: string): Promise<Result<string, UserNotFound>> {
      const replaced = await bioRepo.replaceForUser(userId, bio);

      return replaced.andThen((found) => (found ? ok(bio) : err(USER_NOT_FOUND)));
    },

    /**
     * Checks the user first, as replaceSocialLinks does. The image it replaces is deleted, unless
     * it's still shown elsewhere.
     */
    async replaceProfileImage(
      userId: number,
      slot: ProfileImageSlot,
      imageId: string | null
    ): Promise<Result<Image | null, UserNotFound | UnknownImage | ImageServiceUnavailable>> {
      return safeTry(async function* () {
        yield* await userService.getUserBy(userId);
        let image: OwnedImage | null = null;
        if (imageId !== null) image = yield* await imageService.getOwnImageBy(imageId, userId);

        const replaced = yield* await profileImageRepo.replaceForUser(userId, slot, image);
        // The user was deleted after the check.
        if (replaced === undefined) return err(USER_NOT_FOUND);

        const { replacedImageId } = replaced;
        if (replacedImageId !== null && replacedImageId !== imageId) {
          await imageService.deleteImage(replacedImageId);
        }

        if (image === null) return ok(null);
        return ok({ id: image.id, width: image.width, height: image.height });
      });
    },
  };
}

export type ProfileDeps = {
  userService: Pick<UserService, 'getUserBy' | 'getAccountBy'>;
  tagService: Pick<TagService, 'findOrCreateTags'>;
  imageService: Pick<ImageService, 'getOwnImageBy' | 'deleteImage'>;
  profileImageRepo: Pick<
    ReturnType<typeof createProfileImageRepo>,
    'findByUser' | 'replaceForUser'
  >;
  bioRepo: Pick<ReturnType<typeof createBioRepo>, 'findByUser' | 'replaceForUser'>;
  socialLinkRepo: Pick<ReturnType<typeof createSocialLinkRepo>, 'findByUser' | 'replaceForUser'>;
  interestRepo: Pick<ReturnType<typeof createInterestRepo>, 'findByUser' | 'replaceForUser'>;
  followedAuthorRepo: Pick<
    ReturnType<typeof createFollowedAuthorRepo>,
    'findByUser' | 'replaceForUser'
  >;
  userFollowRepo: Pick<
    ReturnType<typeof createUserFollowRepo>,
    'follow' | 'unfollow' | 'findCounts' | 'findFollowed'
  >;
  postCountRepo: Pick<ReturnType<typeof createPostCountRepo>, 'findByUser'>;
  userSearchRepo: Pick<ReturnType<typeof createUserSearchRepo>, 'search'>;
  userWithInterestsRepo: Pick<ReturnType<typeof createUserWithInterestsRepo>, 'findBy'>;
};

export type ProfileService = ReturnType<typeof createProfileService>;
