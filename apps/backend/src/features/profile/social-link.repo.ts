import type { Selectable } from 'kysely';
import type { UserSocialLink } from '../../db/generated/schema.generated.ts';
import { BaseRepo, transaction } from '../../lib/repo/index.ts';
import type { SocialLinks, SocialPlatform } from './profile.schemas.ts';

type SocialLinkRow = Pick<Selectable<UserSocialLink>, 'platform' | 'url'>;

class SocialLinkRepo extends BaseRepo<'user_social_link'> {
  constructor() {
    super('user_social_link');
  }

  async findByUser(userId: number) {
    const rows = await this.run(() =>
      this.db
        .selectFrom('user_social_link')
        .select(['platform', 'url'])
        .where('userId', '=', userId)
        .execute()
    );
    return rows.map(toSocialLinks);
  }

  /** In one transaction, so that a failed insert keeps the user's old links. */
  replaceForUser(userId: number, links: SocialLinks) {
    return transaction((trx) => this.withDb(trx).deleteAndInsert(userId, links));
  }

  private deleteAndInsert(userId: number, links: SocialLinks) {
    const rows = Object.entries(links)
      .filter((entry): entry is [string, string] => entry[1] !== null)
      .map(([platform, url]) => ({ userId, platform, url }));

    return this.write(async () => {
      await this.db.deleteFrom('user_social_link').where('userId', '=', userId).execute();
      if (rows.length > 0) await this.db.insertInto('user_social_link').values(rows).execute();
    });
  }
}

function toSocialLinks(rows: SocialLinkRow[]): SocialLinks {
  const links: SocialLinks = { linkedin: null, x: null };
  for (const { platform, url } of rows) {
    // The table's CHECK keeps platform to the keys of SocialLinks.
    links[platform as SocialPlatform] = url;
  }
  return links;
}

export const socialLinkRepo = new SocialLinkRepo();
