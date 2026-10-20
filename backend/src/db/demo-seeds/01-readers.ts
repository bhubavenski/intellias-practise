import bcrypt from 'bcrypt';
import type { Knex } from 'knex';
import { PASSWORD_SALT_ROUNDS } from '../../features/user/user.service.ts';
import { findDemoReaderIds, idOf, refuseInProduction } from '../demo-data/lookups.ts';
import { DEMO_PASSWORD, DEMO_READERS } from '../demo-data/readers.ts';

/** The readers with their profiles: bio, links, interests, followed authors and readers. */
export async function seed(knex: Knex): Promise<void> {
  refuseInProduction();
  const password = await bcrypt.hash(DEMO_PASSWORD, PASSWORD_SALT_ROUNDS);

  await knex.transaction(async (trx) => {
    await trx('user')
      .insert(
        DEMO_READERS.map(({ name, email, emailIsPublic, bio }) => ({
          name,
          email,
          emailIsPublic,
          bio,
          password,
        }))
      )
      .onConflict('name')
      .merge(['email', 'emailIsPublic', 'bio', 'password']);

    const readerIds = await findDemoReaderIds(trx);
    const userIds = [...readerIds.values()];
    const tagIds = await findTagIds(trx);
    const authorIds = await findAuthorIds(trx);

    await trx('user_social_link').whereIn('userId', userIds).delete();
    await trx('user_tag_xref').whereIn('userId', userIds).delete();
    await trx('user_author_xref').whereIn('userId', userIds).delete();
    await trx('user_follow_xref').whereIn('followerId', userIds).delete();

    for (const reader of DEMO_READERS) {
      const userId = idOf(readerIds, reader.name, 'reader');

      const links = Object.entries(reader.socialLinks).map(([platform, url]) => ({
        userId,
        platform,
        url,
      }));
      if (links.length > 0) await trx('user_social_link').insert(links);

      const interests = reader.interests.map((name, position) => ({
        userId,
        tagId: idOf(tagIds, name.toLowerCase(), 'tag'),
        position,
      }));
      if (interests.length > 0) await trx('user_tag_xref').insert(interests);

      const followed = reader.followedAuthorKeys.map((key, position) => ({
        userId,
        authorId: idOf(authorIds, key, 'author'),
        position,
      }));
      if (followed.length > 0) await trx('user_author_xref').insert(followed);

      const followedReaders = reader.followedReaders.map((name) => ({
        followerId: userId,
        followedId: idOf(readerIds, name, 'reader'),
      }));
      if (followedReaders.length > 0) await trx('user_follow_xref').insert(followedReaders);
    }
  });
}

/** The tags of the tags seed, by their normalized name. */
async function findTagIds(knex: Knex): Promise<Map<string, number>> {
  const names = DEMO_READERS.flatMap((reader) => reader.interests).map((name) =>
    name.toLowerCase()
  );
  const rows: { id: number; normalizedName: string }[] = await knex('tag')
    .select('id', 'normalizedName')
    .whereIn('normalizedName', names);
  return new Map(rows.map((row) => [row.normalizedName, row.id]));
}

/** The authors of the authors seed, by their Open Library key. */
async function findAuthorIds(knex: Knex): Promise<Map<string, number>> {
  const keys = DEMO_READERS.flatMap((reader) => reader.followedAuthorKeys);
  const rows: { id: number; openLibraryKey: string }[] = await knex('author')
    .select('id', 'openLibraryKey')
    .whereIn('openLibraryKey', keys);
  return new Map(rows.map((row) => [row.openLibraryKey, row.id]));
}
