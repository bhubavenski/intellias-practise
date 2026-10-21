import { err, ok, safeTry, type Result } from 'neverthrow';
import type { Author } from '../author/index.ts';
import type { Image, ImageService, UnknownImage } from '../image/index.ts';
import type { Tag, TagService } from '../tag/index.ts';
import type { User, UserNotFound, UserService } from '../user/index.ts';
import type { bioRepo } from './bio.repo.ts';
import type { followedAuthorRepo } from './followed-author.repo.ts';
import type { interestRepo } from './interest.repo.ts';
import type { postCountRepo } from './post-count.repo.ts';
import type { profileImageRepo } from './profile-image.repo.ts';
import type {
  FollowedUser,
  FollowingPage,
  Profile,
  ProfileImageSlot,
  SocialLinks,
  UserListItem,
  UserSearchPage,
} from './profile.schemas.ts';
import type { socialLinkRepo } from './social-link.repo.ts';
import type { userFollowRepo } from './user-follow.repo.ts';
import type { userSearchRepo } from './user-search.repo.ts';

export type ProfileDeps = {
  userService: Pick<UserService, 'getUserById' | 'getAccount'>;
  tagService: Pick<TagService, 'findOrCreateTags'>;
  imageService: Pick<ImageService, 'getOwnImage' | 'deleteImage'>;
  profileImageRepo: Pick<typeof profileImageRepo, 'findByUser' | 'replaceForUser'>;
  bioRepo: Pick<typeof bioRepo, 'findByUser' | 'replaceForUser'>;
  socialLinkRepo: Pick<typeof socialLinkRepo, 'findByUser' | 'replaceForUser'>;
  interestRepo: Pick<typeof interestRepo, 'findByUser' | 'replaceForUser'>;
  followedAuthorRepo: Pick<typeof followedAuthorRepo, 'findByUser' | 'replaceForUser'>;
  userFollowRepo: Pick<
    typeof userFollowRepo,
    'follow' | 'unfollow' | 'findCounts' | 'findFollowed'
  >;
  postCountRepo: Pick<typeof postCountRepo, 'findByUser'>;
  userSearchRepo: Pick<typeof userSearchRepo, 'search'>;
};

export type UserList = { users: UserListItem[]; nextOffset: number | null };

export type FollowedUserList = { users: FollowedUser[]; nextOffset: number | null };

export type UnknownAuthor = { type: 'UNKNOWN_AUTHOR' };

/** The user to follow or unfollow doesn't exist; USER_NOT_FOUND is about the signed-in user. */
export type UnknownUser = { type: 'UNKNOWN_USER' };

export type CannotFollowYourself = { type: 'CANNOT_FOLLOW_YOURSELF' };

const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };

const UNKNOWN_AUTHOR: UnknownAuthor = { type: 'UNKNOWN_AUTHOR' };

const UNKNOWN_IMAGE: UnknownImage = { type: 'UNKNOWN_IMAGE' };

const UNKNOWN_USER: UnknownUser = { type: 'UNKNOWN_USER' };

const CANNOT_FOLLOW_YOURSELF: CannotFollowYourself = { type: 'CANNOT_FOLLOW_YOURSELF' };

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
    async getProfile(userId: number, viewerId: number): Promise<Result<Profile, UserNotFound>> {
      return safeTry(async function* () {
        const account = yield* await userService.getAccount(userId);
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

    async searchUsers(
      viewerId: number,
      { search, offset, limit }: UserSearchPage
    ): Promise<Result<UserList, never>> {
      return safeTry(async function* () {
        // One more than the page, to tell whether there's a next one.
        const found = yield* await userSearchRepo.search(viewerId, search, limit + 1, offset);
        const hasNextPage = found.length > limit;
        const nextOffset = hasNextPage ? offset + limit : null;

        return ok({ users: found.slice(0, limit), nextOffset });
      });
    },

    /**
     * Checks the user first, as replaceSocialLinks does, and turns the names into tags, creating
     * the ones that don't exist.
     */
    async replaceInterests(userId: number, names: string[]): Promise<Result<Tag[], UserNotFound>> {
      return safeTry(async function* () {
        yield* await userService.getUserById(userId);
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
        yield* await userService.getUserById(userId);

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

    /**
     * Checks the user first, since a delete that removes nothing can't tell a missing user.
     * Unfollowing a user who isn't followed changes nothing.
     */
    async listFollowing(
      followerId: number,
      { offset, limit }: FollowingPage
    ): Promise<Result<FollowedUserList, never>> {
      return safeTry(async function* () {
        // One more than the page, to tell whether there's a next one.
        const found = yield* await userFollowRepo.findFollowed(followerId, limit + 1, offset);
        const hasNextPage = found.length > limit;
        const nextOffset = hasNextPage ? offset + limit : null;

        return ok({ users: found.slice(0, limit), nextOffset });
      });
    },

    async unfollowUser(followerId: number, followedId: number): Promise<Result<void, UnknownUser>> {
      const user = await userService.getUserById(followedId);
      if (user.isErr()) return err(UNKNOWN_USER);

      const unfollowed = await userFollowRepo.unfollow(followerId, followedId);
      // Nothing references a follow.
      if (unfollowed.isErr()) {
        throw new Error('A follow could not be removed', { cause: unfollowed.error });
      }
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
        yield* await userService.getUserById(userId);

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
        yield* await userService.getUserById(userId);
        let image: Image | null = null;
        if (imageId !== null) image = yield* await imageService.getOwnImage(imageId, userId);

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

export type ProfileService = ReturnType<typeof createProfileService>;
