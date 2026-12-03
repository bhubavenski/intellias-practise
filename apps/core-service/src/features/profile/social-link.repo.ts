import { transaction } from '@library-community/service-lib';
import type { Kysely, Selectable, Transaction } from 'kysely';
import type { DB, UserSocialLink } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import type { SocialLinks, SocialPlatform } from './profile.schemas.ts';

export function createSocialLinkRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user_social_link');

  return {
    async findByUser(userId: number) {
      const rows = await run(
        () =>
          db
            .selectFrom('user_social_link')
            .select(['platform', 'url'])
            .where('userId', '=', userId)
            .execute(),
        { errorHandlers: {} }
      );
      return rows.map(toSocialLinks);
    },

    /** In one transaction, so that a failed insert keeps the user's old links. */
    replaceForUser(userId: number, links: SocialLinks) {
      return transaction(db, (trx) => deleteAndInsert(trx, userId, links));
    },
  };

  function deleteAndInsert(trx: Transaction<DB>, userId: number, links: SocialLinks) {
    const rows = Object.entries(links)
      .filter((entry): entry is [string, string] => entry[1] !== null)
      .map(([platform, url]) => ({ userId, platform, url }));

    return run(
      async () => {
        await trx.deleteFrom('user_social_link').where('userId', '=', userId).execute();
        if (rows.length > 0) await trx.insertInto('user_social_link').values(rows).execute();
      },
      { errorHandlers: mapReplaceErrors() }
    );
  }
}

function mapReplaceErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        // The user was deleted after the check.
        case 'userId':
          return USER_NOT_FOUND;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'user_social_link'>;
}

function toSocialLinks(rows: SocialLinkRow[]): SocialLinks {
  const links: SocialLinks = { linkedin: null, x: null };
  for (const { platform, url } of rows) {
    // The table's CHECK keeps platform to the keys of SocialLinks.
    links[platform as SocialPlatform] = url;
  }
  return links;
}

type SocialLinkRow = Pick<Selectable<UserSocialLink>, 'platform' | 'url'>;
