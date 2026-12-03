import type { Kysely } from 'kysely';
import { hashPassword } from '../../features/user/user.utils.ts';
import { findDemoReaderIds, idOf } from '../demo-data/lookups.ts';
import { DEMO_PASSWORD, DEMO_READERS } from '../demo-data/readers.ts';
import type { DB } from '../generated/schema.generated.ts';

/**
 * The readers with their profiles: bio, links, interests, followed authors and readers, and no
 * avatar or cover, so that the posts seed can delete the images that a reader uploaded.
 */
export async function seed(db: Kysely<DB>): Promise<void> {
  const password = await hashPassword(DEMO_PASSWORD);

  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto('user')
      .values(
        DEMO_READERS.map(({ name, email, emailIsPublic, bio }) => ({
          name,
          email,
          emailIsPublic,
          bio,
          password,
        }))
      )
      .onConflict((conflict) =>
        conflict.column('name').doUpdateSet((eb) => ({
          email: eb.ref('excluded.email'),
          emailIsPublic: eb.ref('excluded.emailIsPublic'),
          bio: eb.ref('excluded.bio'),
          password: eb.ref('excluded.password'),
          avatarImageId: null,
          coverImageId: null,
        }))
      )
      .execute();

    const readerIds = await findDemoReaderIds(trx);
    const userIds = [...readerIds.values()];
    const tagIds = await findTagIds(trx);
    const authorIds = await findAuthorIds(trx);

    await trx.deleteFrom('user_social_link').where('userId', 'in', userIds).execute();
    await trx.deleteFrom('user_tag_xref').where('userId', 'in', userIds).execute();
    await trx.deleteFrom('user_author_xref').where('userId', 'in', userIds).execute();
    await trx.deleteFrom('user_follow_xref').where('followerId', 'in', userIds).execute();

    for (const reader of DEMO_READERS) {
      const userId = idOf(readerIds, reader.name, 'reader');

      const links = Object.entries(reader.socialLinks).map(([platform, url]) => ({
        userId,
        platform,
        url,
      }));
      if (links.length > 0) await trx.insertInto('user_social_link').values(links).execute();

      const interests = reader.interests.map((name, position) => ({
        userId,
        tagId: idOf(tagIds, name.toLowerCase(), 'tag'),
        position,
      }));
      if (interests.length > 0) await trx.insertInto('user_tag_xref').values(interests).execute();

      const followed = reader.followedAuthorKeys.map((key, position) => ({
        userId,
        authorId: idOf(authorIds, key, 'author'),
        position,
      }));
      if (followed.length > 0) await trx.insertInto('user_author_xref').values(followed).execute();

      const followedReaders = reader.followedReaders.map((name) => ({
        followerId: userId,
        followedId: idOf(readerIds, name, 'reader'),
      }));
      if (followedReaders.length > 0) {
        await trx.insertInto('user_follow_xref').values(followedReaders).execute();
      }
    }
  });
}

/** The tags of the tags seed, by their normalized name. */
async function findTagIds(db: Kysely<DB>): Promise<Map<string, number>> {
  const names = DEMO_READERS.flatMap((reader) => reader.interests).map((name) =>
    name.toLowerCase()
  );
  const rows = await db
    .selectFrom('tag')
    .select(['id', 'normalizedName'])
    .where('normalizedName', 'in', names)
    .execute();
  return new Map(rows.map((row) => [row.normalizedName!, row.id]));
}

/** The authors of the authors seed, by their Open Library key. */
async function findAuthorIds(db: Kysely<DB>): Promise<Map<string, number>> {
  const keys = DEMO_READERS.flatMap((reader) => reader.followedAuthorKeys);
  const rows = await db
    .selectFrom('author')
    .select(['id', 'openLibraryKey'])
    .where('openLibraryKey', 'in', keys)
    .execute();
  return new Map(rows.map((row) => [row.openLibraryKey, row.id]));
}
