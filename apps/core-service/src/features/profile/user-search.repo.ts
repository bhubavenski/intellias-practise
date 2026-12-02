import { escapeLike } from '@library-community/service-lib';
import { sql, type Kysely, type RawBuilder } from 'kysely';
import { ok, type Result } from 'neverthrow';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import { imageFromJoin } from '../image/index.ts';
import { LIKE_COUNT, POST_COUNT } from './post-count.repo.ts';
import type { UserListItem, UserSearch } from './profile.schemas.ts';

const FOLLOWER_COUNT = sql<number>`(select count(*)::int from user_follow_xref f where f."followedId" = "user".id)`;

export function createUserSearchRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user');

  return {
    /**
     * The users other than the viewer whose name contains `query`, or is close to it (`<%`), and
     * who have every interest and author searched for (`exact`) or some but not all (`partial`).
     * Those with the most of them come first in `partial`, then the names closest to the query,
     * then the users with the most followers.
     */
    async search(
      viewerId: number,
      { query, tagIds, authorKeys, match }: UserSearch,
      limit: number,
      offset: number
    ): Promise<Result<UserListItem[], never>> {
      const searchedCount = tagIds.length + authorKeys.length;
      if (match === 'partial' && searchedCount === 0) return ok([]);

      return run(
        async () => {
          let found = db
            .selectFrom('user')
            .leftJoin('image as avatar', 'avatar.id', 'user.avatarImageId')
            .select([
              'user.id',
              'user.name',
              'user.bio',
              'avatar.id as avatarId',
              'avatar.width as avatarWidth',
              'avatar.height as avatarHeight',
              FOLLOWER_COUNT.as('followerCount'),
              POST_COUNT.as('postCount'),
              LIKE_COUNT.as('likeCount'),
            ])
            .where('user.id', '!=', viewerId);

          if (searchedCount > 0) {
            const matchedCount = matchedCountOf(tagIds, authorKeys);
            if (match === 'exact') {
              found = found.where(matchedCount, '=', searchedCount);
            } else {
              found = found
                .where(matchedCount, '>', 0)
                .where(matchedCount, '<', searchedCount)
                .orderBy(matchedCount, 'desc');
            }
          }
          if (query !== undefined) {
            const contains = `%${escapeLike(query)}%`;
            const startsWith = `${escapeLike(query)}%`;
            found = found
              .where((eb) =>
                eb.or([eb('user.name', 'ilike', contains), sql<boolean>`${query} <% "user".name`])
              )
              .orderBy(sql`lower("user".name) = ${query}`, 'desc')
              .orderBy(sql`lower("user".name) like ${startsWith}`, 'desc')
              .orderBy(sql`word_similarity(${query}, "user".name)`, 'desc');
          }

          const rows = await found
            .orderBy(FOLLOWER_COUNT, 'desc')
            .orderBy('user.name')
            .orderBy('user.id')
            .limit(limit)
            .offset(offset)
            .execute();

          const userIds = rows.map((row) => row.id);
          const interests = Map.groupBy(await findInterests(userIds), (tag) => tag.userId);
          const followedAuthors = Map.groupBy(
            await findFollowedAuthors(userIds),
            (author) => author.userId
          );

          return rows.map((row) => ({
            user: { id: row.id, name: row.name },
            bio: row.bio,
            avatar: imageFromJoin(row.avatarId, row.avatarWidth, row.avatarHeight),
            interests: (interests.get(row.id) ?? []).map(({ id, name }) => ({ id, name })),
            followedAuthors: (followedAuthors.get(row.id) ?? []).map(
              ({ id, name, openLibraryKey, topWork }) => ({ id, name, openLibraryKey, topWork })
            ),
            followerCount: row.followerCount,
            postCount: row.postCount,
            likeCount: row.likeCount,
          }));
        },
        { errorHandlers: {} }
      );
    },
  };

  async function findInterests(userIds: number[]) {
    if (userIds.length === 0) return [];

    return db
      .selectFrom('user_tag_xref')
      .innerJoin('tag', 'tag.id', 'user_tag_xref.tagId')
      .select(['user_tag_xref.userId', 'tag.id', 'tag.name'])
      .where('user_tag_xref.userId', 'in', userIds)
      .orderBy('user_tag_xref.position')
      .execute();
  }

  async function findFollowedAuthors(userIds: number[]) {
    if (userIds.length === 0) return [];

    return db
      .selectFrom('user_author_xref')
      .innerJoin('author', 'author.id', 'user_author_xref.authorId')
      .select([
        'user_author_xref.userId',
        'author.id',
        'author.name',
        'author.openLibraryKey',
        'author.topWork',
      ])
      .where('user_author_xref.userId', 'in', userIds)
      .orderBy('user_author_xref.position')
      .execute();
  }
}

/** How many of the interests and the authors searched for the user has. */
function matchedCountOf(tagIds: number[], authorKeys: string[]): RawBuilder<number> {
  const counts: RawBuilder<number>[] = [];
  if (tagIds.length > 0) {
    counts.push(
      sql<number>`(select count(*) from user_tag_xref t where t."userId" = "user".id and t."tagId" in (${sql.join(tagIds)}))`
    );
  }
  if (authorKeys.length > 0) {
    counts.push(
      sql<number>`(select count(*) from user_author_xref ua join author a on a.id = ua."authorId" where ua."userId" = "user".id and a."openLibraryKey" in (${sql.join(authorKeys)}))`
    );
  }
  return sql<number>`(${sql.join(counts, sql` + `)})::int`;
}
