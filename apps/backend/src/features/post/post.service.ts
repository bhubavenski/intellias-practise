import { err, ok, safeTry, type Result } from 'neverthrow';
import { toPage } from '../../lib/page.ts';
import type { DuplicateKey, InvalidRef } from '../../lib/repo/index.ts';
import type { BookService, UnknownBook } from '../book/index.ts';
import type { ImageService, UnknownImage } from '../image/index.ts';
import type { Tag, TagService } from '../tag/index.ts';
import type { UserNotFound, UserService } from '../user/index.ts';
import type { contentLikeRepo } from './content-like.repo.ts';
import type { PostAccess, postRepo, PostFields, WallCounts } from './post.repo.ts';
import type {
  FeedPeriod,
  FollowingFeedPage,
  NewPost,
  Post,
  PostDraft,
  PostType,
  TrendingFeedPage,
  WallFilters,
  WallPage,
} from './post.schemas.ts';

export type PostNotFound = { type: 'POST_NOT_FOUND' };

export type NotPostAuthor = { type: 'NOT_POST_AUTHOR' };

export type ImageInUse = { type: 'IMAGE_IN_USE' };

export type UnknownPost = { type: 'UNKNOWN_POST' };

export type NotRepostable = { type: 'NOT_REPOSTABLE' };

/** An edit that leaves a post that isn't a repost without a title. */
export type MissingTitle = { type: 'MISSING_TITLE' };

export type Wall = { posts: Post[]; nextBefore: number | null };

export type FollowingFeed = Wall;

export type TrendingFeed = { posts: Post[]; rankedAt: Date; nextOffset: number | null };

/** `isReplayed` when an earlier request with the same idempotency key published the post. */
export type PublishedPost = { post: Post; isReplayed: boolean };

/** What can be wrong with a draft's cover or book, or with its author. */
export type DraftError = UserNotFound | UnknownImage | ImageInUse | UnknownBook;

export type PostDeps = {
  postRepo: Pick<
    typeof postRepo,
    | 'create'
    | 'update'
    | 'delete'
    | 'findAccess'
    | 'findIdByIdempotencyKey'
    | 'findPosts'
    | 'findTrendingPosts'
    | 'countWallPosts'
  >;
  userService: Pick<UserService, 'getUserById'>;
  tagService: Pick<TagService, 'findOrCreateTags'>;
  imageService: Pick<ImageService, 'getOwnImage' | 'deleteImage'>;
  bookService: Pick<BookService, 'findBookId'>;
  contentLikeRepo: Pick<typeof contentLikeRepo, 'like' | 'unlike'>;
};

const POST_NOT_FOUND: PostNotFound = { type: 'POST_NOT_FOUND' };
const NOT_POST_AUTHOR: NotPostAuthor = { type: 'NOT_POST_AUTHOR' };
const UNKNOWN_IMAGE: UnknownImage = { type: 'UNKNOWN_IMAGE' };
const IMAGE_IN_USE: ImageInUse = { type: 'IMAGE_IN_USE' };
const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };
const UNKNOWN_POST: UnknownPost = { type: 'UNKNOWN_POST' };
const NOT_REPOSTABLE: NotRepostable = { type: 'NOT_REPOSTABLE' };
const MISSING_TITLE: MissingTitle = { type: 'MISSING_TITLE' };

export function createPostService({
  postRepo,
  userService,
  tagService,
  imageService,
  bookService,
  contentLikeRepo,
}: PostDeps) {
  return {
    /**
     * A repost of a repost reposts its original, so that reposts aren't nested. An idempotency key
     * that the author already published a post with answers that post, and publishes nothing.
     */
    async createPost(
      authorId: number,
      idempotencyKey: string,
      draft: NewPost
    ): Promise<Result<PublishedPost, DraftError | UnknownPost | NotRepostable>> {
      return safeTry(async function* () {
        const publishedBefore = await findPublishedPost(authorId, idempotencyKey);
        if (publishedBefore) return ok({ post: publishedBefore, isReplayed: true });

        const repostOfId =
          draft.repostOfId === null ? null : yield* await findOriginal(draft.repostOfId, authorId);
        yield* await checkCover(draft.coverImageId, authorId);
        const bookId = yield* await findBookId(draft.bookKey);
        const tags = yield* await tagService.findOrCreateTags(draft.tags);

        const fields = fieldsOf(draft, tags, bookId);
        const created = await postRepo.create(authorId, fields, repostOfId, idempotencyKey);
        if (created.isErr()) {
          // Another request with the key published the post after it was looked up.
          const isKeyTaken =
            created.error.type === 'DUPLICATE_KEY' &&
            created.error.key === 'authorId_idempotencyKey';
          const publishedMeanwhile = isKeyTaken
            ? await findPublishedPost(authorId, idempotencyKey)
            : undefined;
          if (publishedMeanwhile) return ok({ post: publishedMeanwhile, isReplayed: true });

          // The reposted post was deleted after it was checked.
          const isRepostGone =
            created.error.type === 'INVALID_REF' && created.error.key === 'repostOfId';
          return err(isRepostGone ? NOT_REPOSTABLE : toWriteError(created.error));
        }

        const post = await readWrittenPost(created.value, authorId);
        return ok({ post, isReplayed: false });
      });
    },

    /** A post that the viewer may not read isn't found, so that its existence isn't told. */
    async getPost(id: number, viewerId: number): Promise<Result<Post, PostNotFound>> {
      const found = await postRepo.findPosts({ viewerId, ids: [id] });
      const post = found.unwrapOr([]).at(0);
      return post ? ok(post) : err(POST_NOT_FOUND);
    },

    /**
     * A cover that the edit removes or replaces is deleted. A repost stays a repost of the same
     * post, and may be left without a title; any other post needs one.
     */
    async replacePost(
      id: number,
      editorId: number,
      draft: PostDraft
    ): Promise<Result<Post, PostNotFound | NotPostAuthor | MissingTitle | DraftError>> {
      return safeTry(async function* () {
        const access = yield* await findChangeable(id, editorId);
        if (draft.title === null && !access.isRepost) return err(MISSING_TITLE);
        yield* await checkCover(draft.coverImageId, editorId);
        const bookId = yield* await findBookId(draft.bookKey);
        const tags = yield* await tagService.findOrCreateTags(draft.tags);

        const updated = await postRepo.update(id, fieldsOf(draft, tags, bookId));
        if (updated.isErr()) return err(toWriteError(updated.error));

        const replacedCover =
          access.coverImageId !== draft.coverImageId ? access.coverImageId : null;
        if (replacedCover !== null) await imageService.deleteImage(replacedCover);

        return ok(await readWrittenPost(id, editorId));
      });
    },

    /** Its cover is deleted too. */
    async deletePost(
      id: number,
      editorId: number
    ): Promise<Result<void, PostNotFound | NotPostAuthor>> {
      return safeTry(async function* () {
        const access = yield* await findChangeable(id, editorId);

        // Nothing keeps a content row from being deleted: what points to it goes with it.
        await postRepo.delete(id);

        if (access.coverImageId !== null) await imageService.deleteImage(access.coverImageId);
        return ok(undefined);
      });
    },

    /** Liking again changes nothing. */
    async likePost(id: number, userId: number): Promise<Result<void, PostNotFound | UserNotFound>> {
      return safeTry(async function* () {
        yield* await findReadable(id, userId);

        const liked = await contentLikeRepo.like(userId, id);
        if (liked.isErr()) return err(toLikeError(liked.error));
        return ok(undefined);
      });
    },

    /** Removing a like that isn't there changes nothing. */
    async unlikePost(id: number, userId: number): Promise<Result<void, PostNotFound>> {
      return safeTry(async function* () {
        yield* await findReadable(id, userId);

        await contentLikeRepo.unlike(userId, id);
        return ok(undefined);
      });
    },

    /** For the rows that belong to a post, such as its comments, which only its readers see. */
    async checkPostReadable(id: number, viewerId: number): Promise<Result<void, PostNotFound>> {
      const readable = await findReadable(id, viewerId);
      return readable.map(() => undefined);
    },

    /** The user's posts that the viewer may read, and that match the filters. */
    async listUserPosts(
      userId: number,
      viewerId: number,
      { match, visibilities, type, before, limit }: WallPage
    ): Promise<Result<Wall, UserNotFound>> {
      return safeTry(async function* () {
        yield* await userService.getUserById(userId);

        // One more than the page, to tell whether there's a next one.
        const found = yield* await postRepo.findPosts({
          viewerId,
          authorId: userId,
          match,
          visibilities,
          isRepost: isRepostOfType(type),
          before,
          limit: limit + 1,
        });
        const page = toPage(found, limit);

        return ok({ posts: page.items, nextBefore: page.next });
      });
    },

    /** How many of the user's posts that the viewer may read each tag and each book would list. */
    async countUserPosts(
      userId: number,
      viewerId: number,
      { match, visibilities, type }: WallFilters
    ): Promise<Result<WallCounts, UserNotFound>> {
      return safeTry(async function* () {
        yield* await userService.getUserById(userId);

        const counts = yield* await postRepo.countWallPosts({
          viewerId,
          authorId: userId,
          match,
          visibilities,
          isRepost: isRepostOfType(type),
        });
        return ok(counts);
      });
    },

    /**
     * The public posts and reposts of the users the viewer follows, and those for their
     * followers, the newest first.
     */
    async listFollowingFeed(
      viewerId: number,
      { match, period, before, limit }: FollowingFeedPage
    ): Promise<Result<FollowingFeed, never>> {
      return safeTry(async function* () {
        // One more than the page, to tell whether there's a next one.
        const found = yield* await postRepo.findPosts({
          viewerId,
          followedBy: viewerId,
          match,
          publishedSince: periodStart(period, new Date()),
          before,
          limit: limit + 1,
        });
        const page = toPage(found, limit);

        return ok({ posts: page.items, nextBefore: page.next });
      });
    },

    /**
     * Every user's public posts, the ones that draw the most attention first. The first page
     * counts the places up to now; the next ones up to the first page's `rankedAt`.
     */
    async listTrendingFeed(
      viewerId: number,
      { match, period, rankedAt = new Date(), offset, limit }: TrendingFeedPage
    ): Promise<Result<TrendingFeed, never>> {
      return safeTry(async function* () {
        // One more than the page, to tell whether there's a next one.
        const found = yield* await postRepo.findTrendingPosts({
          viewerId,
          match,
          publishedSince: periodStart(period, rankedAt),
          rankedAt,
          offset,
          limit: limit + 1,
        });
        const hasNextPage = found.length > limit;

        return ok({
          posts: found.slice(0, limit),
          rankedAt,
          nextOffset: hasNextPage ? offset + limit : null,
        });
      });
    },
  };

  /** A post that the viewer may not read isn't found, so that its existence isn't told. */
  async function findReadable(
    id: number,
    viewerId: number
  ): Promise<Result<PostAccess, PostNotFound>> {
    const found = await postRepo.findAccess(id, viewerId);
    const access = found.unwrapOr(undefined);
    return access?.isReadable ? ok(access) : err(POST_NOT_FOUND);
  }

  async function findChangeable(
    id: number,
    editorId: number
  ): Promise<Result<PostAccess, PostNotFound | NotPostAuthor>> {
    return safeTry(async function* () {
      const access = yield* await findReadable(id, editorId);
      if (access.authorId !== editorId) return err(NOT_POST_AUTHOR);
      return ok(access);
    });
  }

  /** A cover is one of the author's own images. */
  async function checkCover(
    coverImageId: string | null,
    authorId: number
  ): Promise<Result<void, UnknownImage>> {
    if (coverImageId === null) return ok(undefined);

    const image = await imageService.getOwnImage(coverImageId, authorId);
    return image.map(() => undefined);
  }

  /**
   * The id that a repost of the post points to: the post's, or its original's when it's a repost
   * itself. Any post that the author may read is reposted, apart from a private one.
   */
  async function findOriginal(
    postId: number,
    authorId: number
  ): Promise<Result<number, UnknownPost | NotRepostable>> {
    const reposted = await findReadable(postId, authorId);
    if (reposted.isErr()) return err(UNKNOWN_POST);
    if (!reposted.value.isRepost) {
      return reposted.value.visibility !== 'private' ? ok(postId) : err(NOT_REPOSTABLE);
    }

    const originalId = reposted.value.repostOfId;
    if (originalId === null) return err(NOT_REPOSTABLE);
    const original = await findReadable(originalId, authorId);
    const isRepostable = original.isOk() && original.value.visibility !== 'private';
    return isRepostable ? ok(originalId) : err(NOT_REPOSTABLE);
  }

  async function findBookId(bookKey: string | null): Promise<Result<number | null, UnknownBook>> {
    if (bookKey === null) return ok(null);
    return bookService.findBookId(bookKey);
  }

  async function findPublishedPost(
    authorId: number,
    idempotencyKey: string
  ): Promise<Post | undefined> {
    const found = await postRepo.findIdByIdempotencyKey(authorId, idempotencyKey);
    const id = found.unwrapOr(undefined);
    return id === undefined ? undefined : readWrittenPost(id, authorId);
  }

  /** The author may read their own post, whatever its visibility. */
  async function readWrittenPost(id: number, authorId: number): Promise<Post> {
    const found = await postRepo.findPosts({ viewerId: authorId, ids: [id] });
    const post = found.unwrapOr([]).at(0);
    if (post === undefined) throw new Error(`Post ${id} is gone right after it was written`);
    return post;
  }
}

export type PostService = ReturnType<typeof createPostService>;

/** When a period that ends at `end` starts; `all` has no start. */
function isRepostOfType(type: PostType | undefined): boolean | undefined {
  return type === undefined ? undefined : type === 'repost';
}

function periodStart(period: FeedPeriod, end: Date): Date | undefined {
  const start = new Date(end);
  switch (period) {
    case 'day':
      start.setUTCDate(start.getUTCDate() - 1);
      return start;
    case 'week':
      start.setUTCDate(start.getUTCDate() - 7);
      return start;
    case 'month':
      start.setUTCMonth(start.getUTCMonth() - 1);
      return start;
    case 'year':
      start.setUTCFullYear(start.getUTCFullYear() - 1);
      return start;
    case 'all':
      return undefined;
    default: {
      const unhandled: never = period;
      throw new Error('Unhandled feed period', { cause: unhandled });
    }
  }
}

function fieldsOf(draft: PostDraft, tags: Tag[], bookId: number | null): PostFields {
  return {
    visibility: draft.visibility,
    title: draft.title,
    summary: draft.summary,
    body: draft.body,
    coverImageId: draft.coverImageId,
    bookId,
    tagIds: tags.map((tag) => tag.id),
  };
}

/** What a failed write of a post means, by the key that its constraint is on. */
function toWriteError(error: DuplicateKey | InvalidRef): UserNotFound | UnknownImage | ImageInUse {
  if (error.type === 'DUPLICATE_KEY' && error.key === 'coverImageId') return IMAGE_IN_USE;
  // The author was deleted after their token was issued.
  if (error.key === 'authorId') return USER_NOT_FOUND;
  // The cover was deleted after it was checked.
  if (error.key === 'coverImageId') return UNKNOWN_IMAGE;
  throw new Error('Unexpected failure to write a post', { cause: error });
}

/** What a failed like means, by the key that its foreign key is on. */
function toLikeError(error: InvalidRef): UserNotFound | PostNotFound {
  // The user was deleted after their token was issued.
  if (error.key === 'userId') return USER_NOT_FOUND;
  // The post was deleted after it was read.
  if (error.key === 'contentId') return POST_NOT_FOUND;
  throw new Error('Unexpected failure to like a post', { cause: error });
}
