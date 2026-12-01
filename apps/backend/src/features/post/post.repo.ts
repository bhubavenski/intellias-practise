import { transaction } from '@library-community/service-lib';
import { expressionBuilder, sql, type Kysely, type Transaction } from 'kysely';
import { err, ok, safeTry, type Result } from 'neverthrow';
import type { DB } from '../../db/generated/schema.generated.ts';
import {
  createRepoHelpers,
  escapeLike,
  filterCondition,
  type DbErrorHandlers,
} from '../../lib/repo/index.ts';
import { createContentTagRepo } from './content-tag.repo.ts';
import { createContentRepo, type ContentChanges } from './content.repo.ts';
import { UNKNOWN_IMAGE } from '../image/image.errors.ts';
import { createImageRepo } from '../image/image.repo.ts';
import { IMAGE_IN_USE, NOT_REPOSTABLE } from './post.errors.ts';
import { toBook } from '../book/index.ts';
import type { Post, PostFields, PostMatch, WallCounts } from './post.schemas.ts';
import {
  COMMENT_COUNT,
  LIKE_COUNT,
  originalIdsOf,
  readableBy,
  REPOST_COUNT,
  toPost,
} from './post.utils.ts';
import type { Visibility } from './visibility.ts';

export function createPostRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('post');
  const contentRepo = createContentRepo(db);
  const contentTagRepo = createContentTagRepo(db);

  return {
    /**
     * The content's row, the copy of the cover, the post's row and the tags, in one transaction.
     * Answers the new id.
     */
    create(post: PostToCreate) {
      return transaction(db, async (trx) => {
        const contentRepoInTransaction = createContentRepo(trx);
        const contentTagRepoInTransaction = createContentTagRepo(trx);
        const imageRepoInTransaction = createImageRepo(trx);

        return safeTry(async function* () {
          if (post.cover !== null) yield* await imageRepoInTransaction.create(post.cover);
          const postId = yield* await contentRepoInTransaction.create({
            authorId: post.authorId,
            kind: 'post',
            visibility: post.visibility,
            bookId: post.bookId,
            idempotencyKey: post.idempotencyKey ?? null,
          });
          yield* await insertPost(trx, {
            contentId: postId,
            title: post.title,
            summary: post.summary,
            body: post.body,
            coverImageId: post.cover?.id ?? null,
            repostOfId: post.repostOfId ?? null,
          });
          yield* await contentTagRepoInTransaction.replaceForContent(postId, post.tagIds);
          return ok(postId);
        });
      });
    },

    /**
     * Changes only the fields that `changes` has, in one transaction, and sets `updatedAt`. Tags
     * that `changes` has replace all of the post's tags, and a new cover gets its copy.
     */
    update(postId: number, changes: Partial<PostFields>) {
      const contentChanges: ContentChanges = {};
      if (changes.visibility !== undefined) contentChanges.visibility = changes.visibility;
      if (changes.bookId !== undefined) contentChanges.bookId = changes.bookId;

      const postRowChanges: PostRowChanges = {};
      if (changes.title !== undefined) postRowChanges.title = changes.title;
      if (changes.summary !== undefined) postRowChanges.summary = changes.summary;
      if (changes.body !== undefined) postRowChanges.body = changes.body;
      if (changes.cover !== undefined) postRowChanges.coverImageId = changes.cover?.id ?? null;
      const isPostRowChanged = Object.keys(postRowChanges).length > 0;
      const newCover = changes.cover ?? null;

      return transaction(db, async (trx) => {
        const contentRepoInTransaction = createContentRepo(trx);
        const contentTagRepoInTransaction = createContentTagRepo(trx);
        const imageRepoInTransaction = createImageRepo(trx);

        return safeTry(async function* () {
          if (newCover !== null) yield* await imageRepoInTransaction.create(newCover);
          yield* await contentRepoInTransaction.change(postId, contentChanges);
          if (isPostRowChanged) yield* await changePost(trx, postId, postRowChanges);
          if (changes.tagIds !== undefined) {
            yield* await contentTagRepoInTransaction.replaceForContent(postId, changes.tagIds);
          }
          return ok(undefined);
        });
      });
    },

    /** The content's row goes, and the post's row and its tags with it. */
    delete(postId: number) {
      return contentRepo.delete(postId);
    },

    /**
     * The post's author, visibility, cover and original, and whether `viewerId` may read it. A
     * post that the viewer may not read is found too, with `isReadableByViewer` false; only a post
     * that doesn't exist answers `undefined`.
     */
    findPostForPermissionCheck(postId: number, viewerId: number) {
      return run(
        () =>
          db
            .selectFrom('content')
            .innerJoin('post', 'post.contentId', 'content.id')
            .select([
              'content.authorId',
              'content.visibility',
              readableBy(viewerId).$castTo<boolean>().as('isReadableByViewer'),
              'post.coverImageId',
              'post.isRepost',
              'post.repostOfId',
            ])
            .where('content.id', '=', postId)
            .executeTakeFirst(),
        { errorHandlers: {} }
      );
    },

    findPostIdByIdempotencyKey(authorId: number, idempotencyKey: string) {
      return run(
        async () => {
          const publishedPost = await db
            .selectFrom('content')
            .innerJoin('post', 'post.contentId', 'content.id')
            .select('content.id')
            .where('content.authorId', '=', authorId)
            .where('content.idempotencyKey', '=', idempotencyKey)
            .executeTakeFirst();
          return publishedPost?.id;
        },
        { errorHandlers: {} }
      );
    },

    findPosts,

    /** In the order of their places, the first first. Of two in the same place, the newer first. */
    async findTrendingPosts(trendingFilter: TrendingFilter): Promise<Result<Post[], never>> {
      const rankedRows = await run(
        () => {
          const hoursOld = sql<number>`extract(epoch from (${trendingFilter.rankedAt}::timestamptz - content."createdAt")) / 3600`;
          const score = sql<number>`(${LIKE_COUNT} + 2 * ${COMMENT_COUNT} + 3 * ${REPOST_COUNT}) / power(${hoursOld} + 2, 1.5)`;
          const matchingIds = matchingPostIds(trendingFilter.viewerId, trendingFilter.match);
          return db
            .selectFrom('content')
            .innerJoin('post', 'post.contentId', 'content.id')
            .select('content.id')
            .where(
              postFilterCondition({
                viewerId: trendingFilter.viewerId,
                visibilities: ['public'],
                isRepost: false,
                publishedSince: trendingFilter.publishedSince,
              })
            )
            .where('content.createdAt', '<=', trendingFilter.rankedAt)
            .where('content.id', 'in', matchingIds)
            .orderBy(score, 'desc')
            .orderBy('content.createdAt', 'desc')
            .orderBy('content.id', 'desc')
            .offset(trendingFilter.offset)
            .limit(trendingFilter.limit)
            .execute();
        },
        { errorHandlers: {} }
      );
      if (rankedRows.isErr()) return err(rankedRows.error);

      const rankedPostIds = rankedRows.value.map((rankedRow) => rankedRow.id);
      const foundPosts = await findPosts({
        viewerId: trendingFilter.viewerId,
        postIds: rankedPostIds,
      });
      return foundPosts.map((posts) => {
        const postsById = new Map(posts.map((post) => [post.id, post]));
        // A post deleted between the two reads is left out.
        return rankedPostIds.flatMap((postId) => postsById.get(postId) ?? []);
      });
    },

    /**
     * For each tag, the posts of the wall that match every filter and have the tag; for each
     * book, the posts of the wall about the book that match the other filters. The most posts
     * first.
     */
    countWallPosts(wallFilter: WallFilter) {
      return run(
        async () => {
          const postCountsPerTag = await db
            .selectFrom(wallMatches(wallFilter, wallFilter.match).as('wall'))
            .innerJoin('content_tag_xref', 'content_tag_xref.contentId', 'wall.matchedPostId')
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

          const matchWithoutBook: PostMatch = { ...wallFilter.match, bookKey: undefined };
          const postCountsPerBook = await db
            .selectFrom(wallMatches(wallFilter, matchWithoutBook).as('wall'))
            .innerJoin('content', 'content.id', 'wall.matchedPostId')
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
            tags: postCountsPerTag.map((tagRow) => ({
              tag: { id: tagRow.id, name: tagRow.name },
              postCount: tagRow.postCount,
            })),
            books: postCountsPerBook.map((bookRow) => ({
              book: toBook({
                openLibraryKey: bookRow.openLibraryKey,
                title: bookRow.title,
                authorNames: bookRow.authorNames,
                firstPublishYear: bookRow.firstPublishYear,
                coverId: bookRow.coverId,
                area: bookRow.area,
              }),
              postCount: bookRow.postCount,
            })),
          };
        },
        { errorHandlers: {} }
      );
    },
  };

  /** The newest first. */
  async function findPosts(postFilter: PostFilter): Promise<Result<Post[], never>> {
    if (postFilter.postIds?.length === 0) return ok([]);

    const foundRows = await run(
      () =>
        db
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
            sql<boolean>`exists(select 1 from content_like_xref l where l."contentId" = content.id and l."userId" = ${postFilter.viewerId})`.as(
              'likedByMe'
            ),
            REPOST_COUNT.as('repostCount'),
            'content.createdAt',
            'content.updatedAt',
          ])
          .where(postFilterCondition(postFilter))
          .orderBy('content.id', 'desc')
          .limit(postFilter.limit ?? null)
          .execute(),
      { errorHandlers: {} }
    );
    if (foundRows.isErr()) return err(foundRows.error);

    const postRows = foundRows.value;
    const foundTags = await contentTagRepo.findByContents(postRows.map((postRow) => postRow.id));
    // The originals are never reposts, so this reads one level. The viewer's filter applies to
    // them too: an original that the viewer may not read is left out.
    const originals = await findPosts({
      viewerId: postFilter.viewerId,
      postIds: originalIdsOf(postRows),
    });
    if (originals.isErr()) return err(originals.error);
    const originalsById = new Map(originals.value.map((original) => [original.id, original]));

    return foundTags.map((tagsByPostId) =>
      postRows.map((postRow) => {
        const original =
          postRow.repostOfId === null ? null : (originalsById.get(postRow.repostOfId) ?? null);
        return toPost(postRow, tagsByPostId.get(postRow.id) ?? [], original);
      })
    );
  }

  /**
   * The posts of the wall, each with the content that makes it match: the post itself, or the
   * original of a repost. A repost whose original matches too shows twice.
   */
  function wallMatches(wallFilter: WallFilter, contentFilters: PostMatch) {
    const wallPosts = db
      .selectFrom('content')
      .innerJoin('post', 'post.contentId', 'content.id')
      .where(
        postFilterCondition({
          viewerId: wallFilter.viewerId,
          authorId: wallFilter.authorId,
          visibilities: wallFilter.visibilities,
          isRepost: wallFilter.isRepost,
        })
      );

    const matchingIds = matchingPostIds(wallFilter.viewerId, contentFilters);
    const postsThatMatch = wallPosts
      .select((eb) => [eb.ref('content.id').as('postId'), eb.ref('content.id').as('matchedPostId')])
      .where('content.id', 'in', matchingIds);
    const repostsWhoseOriginalMatches = wallPosts
      .select((eb) => [
        eb.ref('content.id').as('postId'),
        eb.ref('post.repostOfId').as('matchedPostId'),
      ])
      .where('post.repostOfId', 'in', matchingIds)
      .$narrowType<{ matchedPostId: number }>();
    return postsThatMatch.unionAll(repostsWhoseOriginalMatches);
  }

  function postFilterCondition(postFilter: Omit<PostFilter, 'limit'>) {
    const eb = expressionBuilder<DB, 'content' | 'post'>();
    return filterCondition(postFilter, {
      viewerId: (viewerId) => readableBy(viewerId),
      postIds: (postIds) => eb('content.id', 'in', postIds),
      authorId: (authorId) => eb('content.authorId', '=', authorId),
      followerId: (followerId) =>
        eb(
          'content.authorId',
          'in',
          eb
            .selectFrom('user_follow_xref')
            .select('user_follow_xref.followedId')
            .where('user_follow_xref.followerId', '=', followerId)
        ),
      match: (contentFilters) => {
        const matchingIds = matchingPostIds(postFilter.viewerId, contentFilters);
        return eb.or([
          eb('content.id', 'in', matchingIds),
          eb('post.repostOfId', 'in', matchingIds),
        ]);
      },
      visibilities: (visibilities) =>
        visibilities.length === 0 ? undefined : eb('content.visibility', 'in', visibilities),
      isRepost: (isRepost) => eb('post.isRepost', '=', isRepost),
      publishedSince: (publishedSince) => eb('content.createdAt', '>=', publishedSince),
      beforePostId: (beforePostId) => eb('content.id', '<', beforePostId),
    });
  }

  /** The ids of the posts that the viewer may read and that match every filter given. */
  function matchingPostIds(viewerId: number, contentFilters: PostMatch) {
    const eb = expressionBuilder<DB, 'content' | 'post' | 'book'>();
    const contentCondition = filterCondition(contentFilters, {
      // A typo is let through in the title and the summary only: a long body has a part close to
      // almost any short query.
      query: (query) => {
        const containsQueryPattern = `%${escapeLike(query)}%`;
        return eb.or([
          eb('post.searchText', 'like', containsQueryPattern),
          sql<boolean>`${query} <% post."titleAndSummaryText"`,
        ]);
      },
      tagIds: (tagIds) =>
        tagIds.length === 0
          ? undefined
          : eb(
              'content.id',
              'in',
              eb
                .selectFrom('content_tag_xref')
                .select('content_tag_xref.contentId')
                .where('content_tag_xref.tagId', 'in', tagIds)
                .groupBy('content_tag_xref.contentId')
                .having(sql`count(*)`, '=', tagIds.length)
            ),
      bookKey: (bookKey) => eb('book.openLibraryKey', '=', bookKey),
      areas: (areas) => (areas.length === 0 ? undefined : eb('book.area', 'in', areas)),
    });

    return db
      .selectFrom('content')
      .innerJoin('post', 'post.contentId', 'content.id')
      .leftJoin('book', 'book.id', 'content.bookId')
      .select('content.id')
      .where(readableBy(viewerId))
      .where(contentCondition);
  }

  function insertPost(trx: Transaction<DB>, newPostRow: NewPostRow) {
    return run(
      async () => {
        await trx
          .insertInto('post')
          .values({ ...newPostRow, isRepost: newPostRow.repostOfId !== null })
          .execute();
      },
      { errorHandlers: mapCreateErrors() }
    );
  }

  function changePost(
    trx: Transaction<DB>,
    postId: number,
    postRowChanges: PostRowChanges
  ) {
    return run(
      async () => {
        await trx.updateTable('post').set(postRowChanges).where('contentId', '=', postId).execute();
      },
      { errorHandlers: mapUpdateErrors() }
    );
  }
}

function mapCreateErrors() {
  return {
    DUPLICATE_KEY: (violation) => {
      switch (violation.column) {
        case 'coverImageId':
          return IMAGE_IN_USE;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled unique key', { cause: unhandled });
        }
      }
    },
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        // The reposted post was deleted after it was checked.
        case 'repostOfId':
          return NOT_REPOSTABLE;
        // The cover was deleted after it was checked.
        case 'coverImageId':
          return UNKNOWN_IMAGE;
        case 'contentId':
          return undefined;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'post'>;
}

function mapUpdateErrors() {
  return {
    DUPLICATE_KEY: (violation) => {
      switch (violation.column) {
        case 'coverImageId':
          return IMAGE_IN_USE;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled unique key', { cause: unhandled });
        }
      }
    },
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        // The cover was deleted after it was checked.
        case 'coverImageId':
          return UNKNOWN_IMAGE;
        case 'contentId':
        case 'repostOfId':
          return undefined;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'post'>;
}

/**
 * A post to store. `repostOfId` makes it a repost of that post, and `idempotencyKey` is the
 * client's key for the request that publishes it.
 */
export type PostToCreate = PostFields & {
  authorId: number;
  repostOfId?: number | null;
  idempotencyKey?: string | null;
};

/**
 * What it takes to decide whether a viewer may read, change, delete or repost a post, and the
 * cover that an edit or a delete lets go of.
 */
export type PostForPermissionCheck = {
  authorId: number;
  visibility: Visibility;
  isReadableByViewer: boolean;
  coverImageId: string | null;
  isRepost: boolean;
  repostOfId: number | null;
};

/** The posts that `viewerId` may read, as `readableBy` tells. */
export type PostFilter = {
  viewerId: number;
  postIds?: number[] | undefined;
  authorId?: number | undefined;
  /** Only the posts of the users that this user follows. */
  followerId?: number | undefined;
  /** A repost matches when it or its original does. */
  match?: PostMatch | undefined;
  /** Only the posts of any of these visibilities; a repost's own, not its original's. */
  visibilities?: Visibility[] | undefined;
  isRepost?: boolean | undefined;
  publishedSince?: Date | undefined;
  /** Only the posts older than this one. */
  beforePostId?: number | undefined;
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

type PostRowChanges = Partial<Omit<NewPostRow, 'contentId' | 'repostOfId'>>;
