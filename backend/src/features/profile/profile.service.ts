import { err, ok, safeTry, type Result } from 'neverthrow';
import type { Tag, TagService } from '../tag/index.ts';
import type { User, UserNotFound, UserService } from '../user/index.ts';
import type { interestRepo } from './interest.repo.ts';
import type { Profile, SocialLinks } from './profile.schemas.ts';
import type { socialLinkRepo } from './social-link.repo.ts';

export type ProfileDeps = {
  users: Pick<UserService, 'getUserById' | 'getAccount'>;
  tags: Pick<TagService, 'findOrCreateTags'>;
  socialLinks: Pick<typeof socialLinkRepo, 'findByUser' | 'replaceForUser'>;
  interests: Pick<typeof interestRepo, 'findByUser' | 'replaceForUser'>;
};

const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };

export function createProfileService({ users, tags, socialLinks, interests }: ProfileDeps) {
  return {
    /** The email is shown when the user made it public, or to the user themself. */
    async getProfile(userId: number, viewerId: number): Promise<Result<Profile, UserNotFound>> {
      return safeTry(async function* () {
        const account = yield* await users.getAccount(userId);
        const userInterests = yield* await interests.findByUser(userId);
        const links = yield* await socialLinks.findByUser(userId);

        const user: User = { id: account.id, name: account.name };
        const showsEmail = account.emailIsPublic || viewerId === userId;
        const email = showsEmail ? account.email : null;

        return ok({ user, email, interests: userInterests, socialLinks: links });
      });
    },

    /**
     * Checks the user first, as replaceSocialLinks does, and turns the names into tags, creating
     * the ones that don't exist.
     */
    async replaceInterests(userId: number, names: string[]): Promise<Result<Tag[], UserNotFound>> {
      return safeTry(async function* () {
        yield* await users.getUserById(userId);
        const userTags = yield* await tags.findOrCreateTags(names);

        const tagIds = userTags.map((tag) => tag.id);
        const replaced = await interests.replaceForUser(userId, tagIds);
        // INVALID_REF on userId: the user was deleted after the check. The tags can't be gone,
        // since nothing deletes tags.
        if (replaced.isErr()) return err(USER_NOT_FOUND);

        return ok(userTags);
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
        yield* await users.getUserById(userId);

        const replaced = await socialLinks.replaceForUser(userId, links);
        // INVALID_REF on userId: the user was deleted after the check.
        if (replaced.isErr()) return err(USER_NOT_FOUND);

        return ok(links);
      });
    },
  };
}

export type ProfileService = ReturnType<typeof createProfileService>;
