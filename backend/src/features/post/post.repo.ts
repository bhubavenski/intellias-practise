import { expressionBuilder, sql } from 'kysely';
import { err, ok, safeTry, type Result } from 'neverthrow';
import { BaseRepo, escapeLike, transaction } from '../../lib/repo/index.ts';
import type { DB } from '../../db/generated/schema.generated.ts';
import { contentTagRepo } from './content-tag.repo.ts';
import { contentRepo } from './content.repo.ts';
import { toBook, type Book, type BookArea } from '../book/index.ts';
import { imageFromJoin } from '../image/index.ts';
import type { Tag } from '../tag/index.ts';
import type { Post, PostMatch, Visibility } from './post.schemas.ts';

export type PostFields = {
  visibility: Visibility;
  title: string | null;
  summary: string | null;
  body: string;
  coverImageId: string | null;
  bookId: number | null;
  tagIds: number[];
};

/** Who may read and change a post, and the cover that an edit or a delete lets go of. */
export type PostAccess = {
  authorId: number;
  visibility: Visibility;
  /** Whether the viewer that the access was found for may read the post. */
  isReadable: boolean;
  coverImageId: string | null;
  isRepost: boolean;
  repostOfId: number | null;
};

/** The posts that `viewerId` may read, as `readableBy` tells. */
export type PostFilter = {
  viewerId: number;
  ids?: number[] | undefined;
  authorId?: number | undefined;
  /** Only the posts of the users that this user follows. */
  followedBy?: number | undefined;
  /** A repost matches when it or its original does. */
  match?: PostMatch | undefined;
  /** Only the posts of any of these visibilities; a repost's own, not its original's. */
  visibilities?: Visibility[] | undefined;
  isRepost?: boolean | undefined;
  publishedSince?: Date | undefined;
  /** Only the posts older than this one. */
  before?: number | undefined;
  limit?: number | undefined;
};

/** The posts of one author that `viewerId` may read, as their wall filters them. */
export type WallFilter = {
  viewerId: number;
  authorId: number;
  /** A repost matches when it or its original does. */
  match: PostMatch;
  /** A repost's own, not its original's. */
  visibilities: Visibility[];
  isRepost: boolean | undefined;
};

/** How many posts of a wall each tag and each book would list. */
export type WallCounts = {
  tags: { tag: Tag; postCount: number }[];
  books: { book: Book; postCount: number }[];
};

/** Public posts that aren't reposts, with their ages counted up to `rankedAt`. */
export type TrendingFilter = {
  viewerId: number;
  match: PostMatch;
  publishedSince: Date | undefined;
  rankedAt: Date;
  offset: number;
  limit: number;
};

type NewPostRow = {
  contentId: number;
  title: string | null;
  summary: string | null;
  body: string;
  coverImageId: string | null;
  repostOfId: number | null;
};

const LIKE_COUNT = sql<number>`(select count(*)::int from content_like_xref l where l."contentId" = content.id)`;

const COMMENT_COUNT = sql<number>`(select count(*)::int from comment c where c."contentId" = content.id)`;

const REPOST_COUNT = sql<number>`(select count(*)::int from post r where r."repostOfId" = content.id)`;

class PostRepo extends BaseRepo<'post'> {
  constructor() {
    super('post');
  }

  /**
   * The content's row, the post's row and the tags, in one transaction. Answers the new id.
   * `repostOfId` makes it a repost of that post, and `idempotencyKey` is the client's key for the
   * request that publishes it.
   */
  create(
    authorId: number,
    { visibility, title, summary, body, coverImageId, bookId, tagIds }: PostFields,
    repostOfId: number | null = null,
    idempotencyKey: string | null = null
  ) {
    return transaction(async (trx) => {
      const contents = contentRepo.withDb(trx);
      const posts = this.withDb(trx);
      const contentTags = contentTagRepo.withDb(trx);

      return safeTry(async function* () {
        const id = yield* await contents.create({
          authorId,
          kind: 'post',
          visibility,
          bookId,
          idempotencyKey,
        });
        yield* await posts.insertPost({
          contentId: id,
          title,
          summary,
          body,
          coverImageId,
          repostOfId,
        });
        yield* await contentTags.replaceForContent(id, tagIds);
        return ok(id);
      });
    });
  }

  /** Replaces all of the post's fields in one transaction, and sets `updatedAt`. */
  update(
    id: number,
    { visibility, title, summary, body, coverImageId, bookId, tagIds }: PostFields
  ) {
    return transaction(async (trx) => {
      const contents = contentRepo.withDb(trx);
      const posts = this.withDb(trx);
      const contentTags = contentTagRepo.withDb(trx);

      return safeTry(async function* () {
        yield* await contents.change(id, { visibility, bookId });
        yield* await posts.changePost(id, { title, summary, body, coverImageId });
        yield* await contentTags.replaceForContent(id, tagIds);
        return ok(undefined);
      });
    });
  }

  /** The content's row goes, and the post's row and its tags with it. */
  delete(id: number) {
    return contentRepo.delete(id);
  }

  findAccess(id: number, viewerId: number) {
    return this.run<PostAccess | undefined>(async () => {
      const found = await this.db
        .selectFrom('content')
        .innerJoin('post', 'post.contentId', 'content.id')
        .select([
          'content.authorId',
          'content.visibility',
          readableBy(viewerId).$castTo<boolean>().as('isReadable'),
          'post.coverImageId',
          'post.isRepost',
          'post.repostOfId',
        ])
        .where('content.id', '=', id)
        .executeTakeFirst();
      return found && { ...found, visibility: found.visibility as Visibility };
    });
  }

  findIdByIdempotencyKey(authorId: number, idempotencyKey: string) {
    return this.run<number | undefined>(async () => {
      const found = await this.db
        .selectFrom('content')
        .innerJoin('post', 'post.contentId', 'content.id')
        .select('content.id')
        .where('content.authorId', '=', authorId)
        .where('content.idempotencyKey', '=', idempotencyKey)
        .executeTakeFirst();
      return found?.id;
    });
  }

  /** The newest first. */
  async findPosts({
    viewerId,
    ids,
    authorId,
    followedBy,
    match,
    visibilities,
    isRepost,
    publishedSince,
    before,
    limit,
  }: PostFilter): Promise<Result<Post[], never>> {
    if (ids?.length === 0) return ok([]);

    const rows = await this.run(() => {
      let query = this.db
        .selectFrom('content')
        .innerJoin('post', 'post.contentId', 'content.id')
        .innerJoin('user', 'user.id', 'content.authorId')
        .leftJoin('image', 'image.id', 'post.coverImageId')
        .leftJoin('image as avatar', 'avatar.id', 'user.avatarImageId')
        .leftJoin('book', 'book.id', 'content.bookId')
        .select([
          'content.id',
          'content.authorId',
          'user.name as authorName',
          'avatar.id as avatarId',
          'avatar.width as avatarWidth',
          'avatar.height as avatarHeight',
          'content.visibility',
          'post.title',
          'post.summary',
          'post.body',
          'post.isRepost',
          'post.repostOfId',
          'image.id as coverId',
          'image.width as coverWidth',
          'image.height as coverHeight',
          'book.openLibraryKey as bookKey',
          'book.title as bookTitle',
          'book.authorNames as bookAuthorNames',
          'book.firstPublishYear as bookFirstPublishYear',
          'book.coverId as bookCoverId',
          'book.area as bookArea',
          LIKE_COUNT.as('likeCount'),
          COMMENT_COUNT.as('commentCount'),
          sql<boolean>`exists(select 1 from content_like_xref l where l."contentId" = content.id and l."userId" = ${viewerId})`.as(
            'likedByMe'
          ),
          REPOST_COUNT.as('repostCount'),
          'content.createdAt',
          'content.updatedAt',
        ])
        .where(readableBy(viewerId))
        .orderBy('content.id', 'desc');

      if (ids !== undefined) query = query.where('content.id', 'in', ids);
      if (authorId !== undefined) query = query.where('content.authorId', '=', authorId);
      if (followedBy !== undefined) {
        query = query.where('content.authorId', 'in', (eb) =>
          eb
            .selectFrom('user_follow_xref')
            .select('user_follow_xref.followedId')
            .where('user_follow_xref.followerId', '=', followedBy)
        );
      }
      if (match !== undefined) {
        const matching = this.matchingIds(viewerId, match);
        query = query.where((eb) =>
          eb.or([eb('content.id', 'in', matching), eb('post.repostOfId', 'in', matching)])
        );
      }
      if (visibilities !== undefined && visibilities.length > 0) {
        query = query.where('content.visibility', 'in', visibilities);
      }
      if (isRepost !== undefined) query = query.where('post.isRepost', '=', isRepost);
      if (publishedSince !== undefined) {
        query = query.where('content.createdAt', '>=', publishedSince);
      }
      if (before !== undefined) query = query.where('content.id', '<', before);
      if (limit !== undefined) query = query.limit(limit);

      return query.execute();
    });
    if (rows.isErr()) return err(rows.error);

    const found = rows.value;
    const tags = await contentTagRepo.findByContents(found.map((row) => row.id));
    // The originals are never reposts, so this reads one level. The viewer's filter applies to
    // them too: an original that the viewer may not read is left out.
    const originals = await this.findPosts({ viewerId, ids: originalIdsOf(found) });
    if (originals.isErr()) return err(originals.error);
    const originalsById = new Map(originals.value.map((original) => [original.id, original]));

    return tags.map((tagsByContent) =>
      found.map((row) => {
        const repostOf =
          row.repostOfId === null ? null : (originalsById.get(row.repostOfId) ?? null);
        return toPost(row, tagsByContent.get(row.id) ?? [], repostOf);
      })
    );
  }

  /** In the order of their places, the first first. Of two in the same place, the newer first. */
  async findTrendingPosts({
    viewerId,
    match,
    publishedSince,
    rankedAt,
    offset,
    limit,
  }: TrendingFilter): Promise<Result<Post[], never>> {
    const ranked = await this.run(() => {
      const hoursOld = sql<number>`extract(epoch from (${rankedAt}::timestamptz - content."createdAt")) / 3600`;
      const score = sql<number>`(${LIKE_COUNT} + 2 * ${COMMENT_COUNT} + 3 * ${REPOST_COUNT}) / power(${hoursOld} + 2, 1.5)`;
      let query = this.db
        .selectFrom('content')
        .innerJoin('post', 'post.contentId', 'content.id')
        .select('content.id')
        .where('content.visibility', '=', 'public')
        .where('post.isRepost', '=', false)
        .where('content.createdAt', '<=', rankedAt)
        .where('content.id', 'in', this.matchingIds(viewerId, match))
        .orderBy(score, 'desc')
        .orderBy('content.createdAt', 'desc')
        .orderBy('content.id', 'desc')
        .offset(offset)
        .limit(limit);

      if (publishedSince !== undefined) {
        query = query.where('content.createdAt', '>=', publishedSince);
      }

      return query.execute();
    });
    if (ranked.isErr()) return err(ranked.error);

    const rankedIds = ranked.value.map((row) => row.id);
    const found = await this.findPosts({ viewerId, ids: rankedIds });
    return found.map((posts) => {
      const postsById = new Map(posts.map((post) => [post.id, post]));
      // A post deleted between the two reads is left out.
      return rankedIds.flatMap((id) => postsById.get(id) ?? []);
    });
  }

  /**
   * For each tag, the posts of the wall that match every filter and have the tag; for each book,
   * the posts of the wall about the book that match the other filters. The most posts first.
   */
  countWallPosts(filter: WallFilter) {
    return this.run<WallCounts>(async () => {
      const byTag = await this.db
        .selectFrom(this.wallMatches(filter, filter.match).as('wall'))
        .innerJoin('content_tag_xref', 'content_tag_xref.contentId', 'wall.matchedId')
        .innerJoin('tag', 'tag.id', 'content_tag_xref.tagId')
        .select([
          'tag.id',
          'tag.name',
          sql<number>`count(distinct wall."postId")::int`.as('postCount'),
        ])
        .groupBy(['tag.id', 'tag.name'])
        .orderBy('postCount', 'desc')
        .orderBy('tag.normalizedName')
        .execute();

      const withoutBook: PostMatch = { ...filter.match, bookKey: undefined };
      const byBook = await this.db
        .selectFrom(this.wallMatches(filter, withoutBook).as('wall'))
        .innerJoin('content', 'content.id', 'wall.matchedId')
        .innerJoin('book', 'book.id', 'content.bookId')
        .select([
          'book.openLibraryKey',
          'book.title',
          'book.authorNames',
          'book.firstPublishYear',
          'book.coverId',
          'book.area',
          sql<number>`count(distinct wall."postId")::int`.as('postCount'),
        ])
        .groupBy('book.id')
        .orderBy('postCount', 'desc')
        .orderBy('book.title')
        .execute();

      return {
        tags: byTag.map(({ id, name, postCount }) => ({ tag: { id, name }, postCount })),
        books: byBook.map(({ postCount, area, ...book }) => ({
          // The table's CHECK allows only the areas.
          book: toBook({ ...book, area: area as BookArea }),
          postCount,
        })),
      };
    });
  }

  /**
   * The posts of the wall, each with the content that makes it match: the post itself, or the
   * original of a repost. A repost whose original matches too shows twice.
   */
  private wallMatches(
    { viewerId, authorId, visibilities, isRepost }: WallFilter,
    match: PostMatch
  ) {
    let wall = this.db
      .selectFrom('content')
      .innerJoin('post', 'post.contentId', 'content.id')
      .where(readableBy(viewerId))
      .where('content.authorId', '=', authorId);
    if (visibilities.length > 0) wall = wall.where('content.visibility', 'in', visibilities);
    if (isRepost !== undefined) wall = wall.where('post.isRepost', '=', isRepost);

    const matching = this.matchingIds(viewerId, match);
    const itself = wall
      .select(['content.id as postId', 'content.id as matchedId'])
      .where('content.id', 'in', matching);
    const original = wall
      .select(['content.id as postId', 'post.repostOfId as matchedId'])
      .where('post.repostOfId', 'in', matching)
      .$narrowType<{ matchedId: number }>();
    return itself.unionAll(original);
  }

  /** The ids of the posts that the viewer may read and that match every filter given. */
  private matchingIds(viewerId: number, { query, tagIds, bookKey, areas }: PostMatch) {
    let matching = this.db
      .selectFrom('content')
      .innerJoin('post', 'post.contentId', 'content.id')
      .leftJoin('book', 'book.id', 'content.bookId')
      .select('content.id')
      .where(readableBy(viewerId));

    // A typo is let through in the title and the summary only: a long body has a part close to
    // almost any short query.
    if (query !== undefined) {
      const contains = `%${escapeLike(query)}%`;
      matching = matching.where((eb) =>
        eb.or([
          eb('post.searchText', 'like', contains),
          sql<boolean>`${query} <% post."titleAndSummaryText"`,
        ])
      );
    }
    if (tagIds.length > 0) {
      matching = matching.where('content.id', 'in', (eb) =>
        eb
          .selectFrom('content_tag_xref')
          .select('content_tag_xref.contentId')
          .where('content_tag_xref.tagId', 'in', tagIds)
          .groupBy('content_tag_xref.contentId')
          .having(sql`count(*)`, '=', tagIds.length)
      );
    }
    if (bookKey !== undefined) matching = matching.where('book.openLibraryKey', '=', bookKey);
    if (areas.length > 0) matching = matching.where('book.area', 'in', areas);

    return matching;
  }

  private insertPost(row: NewPostRow) {
    return this.write(async () => {
      await this.db
        .insertInto('post')
        .values({ ...row, isRepost: row.repostOfId !== null })
        .execute();
    });
  }

  private changePost(contentId: number, fields: Omit<NewPostRow, 'contentId' | 'repostOfId'>) {
    return this.write(async () => {
      await this.db.updateTable('post').set(fields).where('contentId', '=', contentId).execute();
    });
  }
}

export const postRepo = new PostRepo();

/**
 * Whether `viewerId` may read the content: a public one, their own, or one for the followers of a
 * user they follow.
 */
function readableBy(viewerId: number) {
  const eb = expressionBuilder<DB, 'content'>();
  const followedIds = eb
    .selectFrom('user_follow_xref')
    .select('user_follow_xref.followedId')
    .where('user_follow_xref.followerId', '=', viewerId);

  return eb.or([
    eb('content.visibility', '=', 'public'),
    eb('content.authorId', '=', viewerId),
    eb.and([
      eb('content.visibility', '=', 'followers'),
      eb('content.authorId', 'in', followedIds),
    ]),
  ]);
}

type PostRow = {
  id: number;
  authorId: number;
  authorName: string;
  avatarId: string | null;
  avatarWidth: number | null;
  avatarHeight: number | null;
  visibility: string;
  title: string | null;
  summary: string | null;
  body: string;
  coverId: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  bookKey: string | null;
  bookTitle: string | null;
  bookAuthorNames: string[] | null;
  bookFirstPublishYear: number | null;
  bookCoverId: number | null;
  bookArea: string | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isRepost: boolean;
  repostOfId: number | null;
  repostCount: number;
  createdAt: Date;
  updatedAt: Date;
};

function toPost(row: PostRow, tags: Tag[], repostOf: Post | null): Post {
  return {
    id: row.id,
    author: {
      id: row.authorId,
      name: row.authorName,
      avatar: imageFromJoin(row.avatarId, row.avatarWidth, row.avatarHeight),
    },
    // The table's CHECK allows only the visibilities.
    visibility: row.visibility as Visibility,
    title: row.title,
    summary: row.summary,
    body: row.body,
    coverImage: imageFromJoin(row.coverId, row.coverWidth, row.coverHeight),
    book: bookOf(row),
    tags,
    likeCount: row.likeCount,
    commentCount: row.commentCount,
    likedByMe: row.likedByMe,
    isRepost: row.isRepost,
    repostOf,
    repostCount: row.repostCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The left join leaves the book's columns null when the post is about no book. */
function bookOf(row: PostRow): Book | null {
  if (row.bookKey === null || row.bookTitle === null || row.bookArea === null) return null;
  return toBook({
    openLibraryKey: row.bookKey,
    title: row.bookTitle,
    authorNames: row.bookAuthorNames ?? [],
    firstPublishYear: row.bookFirstPublishYear,
    coverId: row.bookCoverId,
    // The table's CHECK allows only the areas.
    area: row.bookArea as BookArea,
  });
}

function originalIdsOf(rows: { repostOfId: number | null }[]): number[] {
  return rows.flatMap((row) => (row.repostOfId === null ? [] : [row.repostOfId]));
}
