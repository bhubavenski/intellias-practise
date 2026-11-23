import { err, ok, safeTry, type Result } from 'neverthrow';
import { toOffsetPage } from '../../lib/page.ts';
import type { Author } from '../author/index.ts';
import { UNKNOWN_IMAGE, type UnknownImage } from '../image/image.errors.ts';
import type { Image, ImageService } from '../image/index.ts';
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
  UNKNOWN_AUTHOR,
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
  UserSearchPage,
} from './profile.schemas.ts';
import type { createSocialLinkRepo } from './social-link.repo.ts';
import type { createUserFollowRepo } from './user-follow.repo.ts';
import type { createUserSearchRepo } from './user-search.repo.ts';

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

    /**
     * Checks the user first, as replaceSocialLinks does, and turns the names into tags, creating
     * the ones that don't exist.
     */
    async replaceInterests(userId: number, names: string[]): Promise<Result<Tag[], UserNotFound>> {
      return safeTry(async function* () {
        yield* await userService.getUserBy(userId);
        const userTags = yield* await tagService.findOrCreateTags(names);

        const tagIds = userTags.map((tag) => tag.id);
        const replaced = await interestRepo.replaceForUser(userId, tagIds);
        // INVALID_REF on userId: the user was deleted after the check. The tags can't be gone,
        // since nothing deletes tags.
        if (replaced.isErr()) return err(USER_NOT_FOUND);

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

        const replaced = await followedAuthorRepo.replaceForUser(userId, [...new Set(authorIds)]);
        if (replaced.isErr()) {
          // INVALID_REF on userId: the user was deleted after the check.
          return err(replaced.error.key === 'authorId' ? UNKNOWN_AUTHOR : USER_NOT_FOUND);
        }

        return followedAuthorRepo.findByUser(userId);
      });
    },

    /** Following again changes nothing. */
    async followUser(
      followerId: number,
      followedId: number
    ): Promise<Result<void, UnknownUser | CannotFollowYourself | UserNotFound>> {
      if (followerId === followedId) return err(CANNOT_FOLLOW_YOURSELF);

      const followed = await userFollowRepo.follow(followerId, followedId);
      if (followed.isErr()) {
        // INVALID_REF on followerId: the signed-in user was deleted after their token was issued.
        return err(followed.error.key === 'followedId' ? UNKNOWN_USER : USER_NOT_FOUND);
      }
      return ok(undefined);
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

        const replaced = await socialLinkRepo.replaceForUser(userId, links);
        // INVALID_REF on userId: the user was deleted after the check.
        if (replaced.isErr()) return err(USER_NOT_FOUND);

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
    ): Promise<Result<Image | null, UserNotFound | UnknownImage>> {
      return safeTry(async function* () {
        yield* await userService.getUserBy(userId);
        let image: Image | null = null;
        if (imageId !== null) image = yield* await imageService.getOwnImageBy(imageId, userId);

        const replaced = await profileImageRepo.replaceForUser(userId, slot, imageId);
        // INVALID_REF on the image: it was deleted after the check.
        if (replaced.isErr()) return err(UNKNOWN_IMAGE);
        // The user was deleted after the check.
        if (replaced.value === undefined) return err(USER_NOT_FOUND);

        const { replacedImageId } = replaced.value;
        if (replacedImageId !== null && replacedImageId !== imageId) {
          await imageService.deleteImage(replacedImageId);
        }

        return ok(image);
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
};

export type ProfileService = ReturnType<typeof createProfileService>;
