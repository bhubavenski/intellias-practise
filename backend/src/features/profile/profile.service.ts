import { err, ok, safeTry, type Result } from 'neverthrow';
import type { Author } from '../author/index.ts';
import type { Tag, TagService } from '../tag/index.ts';
import type { User, UserNotFound, UserService } from '../user/index.ts';
import type { followedAuthorRepo } from './followed-author.repo.ts';
import type { interestRepo } from './interest.repo.ts';
import type { Profile, SocialLinks } from './profile.schemas.ts';
import type { socialLinkRepo } from './social-link.repo.ts';

export type ProfileDeps = {
  userService: Pick<UserService, 'getUserById' | 'getAccount'>;
  tagService: Pick<TagService, 'findOrCreateTags'>;
  socialLinkRepo: Pick<typeof socialLinkRepo, 'findByUser' | 'replaceForUser'>;
  interestRepo: Pick<typeof interestRepo, 'findByUser' | 'replaceForUser'>;
  followedAuthorRepo: Pick<typeof followedAuthorRepo, 'findByUser' | 'replaceForUser'>;
};

export type UnknownAuthor = { type: 'UNKNOWN_AUTHOR' };

const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };

const UNKNOWN_AUTHOR: UnknownAuthor = { type: 'UNKNOWN_AUTHOR' };

export function createProfileService({
  userService,
  tagService,
  socialLinkRepo,
  interestRepo,
  followedAuthorRepo,
}: ProfileDeps) {
  return {
    /** The email is shown when the user made it public, or to the user themself. */
    async getProfile(userId: number, viewerId: number): Promise<Result<Profile, UserNotFound>> {
      return safeTry(async function* () {
        const account = yield* await userService.getAccount(userId);
        const userInterests = yield* await interestRepo.findByUser(userId);
        const authors = yield* await followedAuthorRepo.findByUser(userId);
        const links = yield* await socialLinkRepo.findByUser(userId);

        const user: User = { id: account.id, name: account.name };
        const showsEmail = account.emailIsPublic || viewerId === userId;
        const email = showsEmail ? account.email : null;

        return ok({
          user,
          email,
          interests: userInterests,
          followedAuthors: authors,
          socialLinks: links,
        });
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
  };
}

export type ProfileService = ReturnType<typeof createProfileService>;
