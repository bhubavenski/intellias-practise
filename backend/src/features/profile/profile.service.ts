import { err, ok, safeTry, type Result } from 'neverthrow';
import type { UserNotFound, UserService } from '../user/index.ts';
import type { Profile, SocialLinks } from './profile.schemas.ts';
import type { socialLinkRepo } from './social-link.repo.ts';

export type ProfileUsers = Pick<UserService, 'getUserById'>;

export type SocialLinkRepo = Pick<typeof socialLinkRepo, 'findByUser' | 'replaceForUser'>;

export function createProfileService(users: ProfileUsers, socialLinks: SocialLinkRepo) {
  return {
    async getProfile(userId: number): Promise<Result<Profile, UserNotFound>> {
      return safeTry(async function* () {
        const user = yield* await users.getUserById(userId);
        const links = yield* await socialLinks.findByUser(userId);

        return ok({ user, socialLinks: links });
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
        if (replaced.isErr()) return err<never, UserNotFound>({ type: 'USER_NOT_FOUND' });

        return ok(links);
      });
    },
  };
}

export type ProfileService = ReturnType<typeof createProfileService>;
