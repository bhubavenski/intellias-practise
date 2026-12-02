import { toOffsetPage, toPage } from '@library-community/service-lib';
import { err, ok, safeTry, type Result } from 'neverthrow';
import type { BookService, UnknownBook } from '../book/index.ts';
import type { ImageServiceUnavailable } from '../image-client/index.ts';
import type { ImageService, OwnedImage, UnknownImage } from '../image/index.ts';
import type { TagService } from '../tag/index.ts';
import type { UserNotFound, UserService } from '../user/index.ts';
import type { createContentLikeRepo } from './content-like.repo.ts';
import {
  MISSING_TITLE,
  NOT_POST_AUTHOR,
  NOT_REPOSTABLE,
  POST_NOT_FOUND,
  UNKNOWN_POST,
  type DraftError,
  type MissingTitle,
  type NotPostAuthor,
  type NotRepostable,
  type PostNotFound,
  type UnknownPost,
} from './post.errors.ts';
import type { PostForPermissionCheck, createPostRepo } from './post.repo.ts';
import type {
  FollowingFeed,
  FollowingFeedPage,
  NewPost,
  Post,
  PostChanges,
  PostFields,
  PublishedPost,
  TrendingFeed,
  TrendingFeedPage,
  Wall,
  WallCounts,
  WallFilters,
  WallPage,
} from './post.schemas.ts';
import { fieldsOf, isRepostOfType, periodStart } from './post.utils.ts';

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
    ): Promise<
      Result<PublishedPost, DraftError | UnknownPost | NotRepostable | ImageServiceUnavailable>
    > {
      return safeTry(async function* () {
        const publishedBefore = await findPublishedPost(authorId, idempotencyKey);
        if (publishedBefore) return ok({ post: publishedBefore, isReplayed: true });

        const repostOfId =
          draft.repostOfId === null ? null : yield* await findOriginal(draft.repostOfId, authorId);
        const cover = yield* await findCover(draft.coverImageId, authorId);
        const bookId = yield* await findBookId(draft.bookKey);
        const tags = yield* await tagService.findOrCreateTags(draft.tags);

        const postFields = fieldsOf(draft, tags, bookId, cover);
        const created = await postRepo.create({
          authorId,
          ...postFields,
          repostOfId,
          idempotencyKey,
        });
        if (created.isErr()) {
          if (created.error.type !== 'IDEMPOTENCY_KEY_TAKEN') return err(created.error);

          // Another request with the key published the post after it was looked up.
          const publishedByOtherRequest = await findPublishedPost(authorId, idempotencyKey);
          if (publishedByOtherRequest === undefined) {
            throw new Error('The idempotency key is taken, but no post of the author has it');
          }
          return ok({ post: publishedByOtherRequest, isReplayed: true });
        }

        const post = await readWrittenPost(created.value, authorId);
        return ok({ post, isReplayed: false });
      });
    },

    /** A post that the viewer may not read isn't found, so that its existence isn't told. */
    async getPostBy(postId: number, viewerId: number): Promise<Result<Post, PostNotFound>> {
      const found = await postRepo.findPosts({ viewerId, postIds: [postId] });
      const post = found.unwrapOr([]).at(0);
      return post ? ok(post) : err(POST_NOT_FOUND);
    },

    /**
     * Changes only the fields that `changes` has. A cover that the edit removes or replaces is
     * deleted. A repost stays a repost of the same post, and may be left without a title; any
     * other post needs one.
     */
    async changePost(
      postId: number,
      editorId: number,
      changes: PostChanges
    ): Promise<
      Result<
        Post,
        PostNotFound | NotPostAuthor | MissingTitle | DraftError | ImageServiceUnavailable
      >
    > {
      return safeTry(async function* () {
        const postBeforeEdit = yield* await findChangeable(postId, editorId);
        if (changes.title === null && !postBeforeEdit.isRepost) return err(MISSING_TITLE);
        const fieldChanges = yield* await findFieldChanges(changes, editorId);

        yield* await postRepo.update(postId, fieldChanges);

        const isCoverChanged =
          changes.coverImageId !== undefined &&
          changes.coverImageId !== postBeforeEdit.coverImageId;
        if (isCoverChanged && postBeforeEdit.coverImageId !== null) {
          await imageService.deleteImage(postBeforeEdit.coverImageId);
        }

        return ok(await readWrittenPost(postId, editorId));
      });
    },

    /** Its cover is deleted too. */
    async deletePost(
      postId: number,
      editorId: number
    ): Promise<Result<void, PostNotFound | NotPostAuthor>> {
      return safeTry(async function* () {
        const deletedPost = yield* await findChangeable(postId, editorId);

        // Nothing keeps a content row from being deleted: what points to it goes with it.
        await postRepo.delete(postId);

        if (deletedPost.coverImageId !== null) {
          await imageService.deleteImage(deletedPost.coverImageId);
        }
        return ok(undefined);
      });
    },

    /** Liking again changes nothing. */
    async likePost(
      postId: number,
      userId: number
    ): Promise<Result<void, PostNotFound | UserNotFound>> {
      return safeTry(async function* () {
        yield* await findReadable(postId, userId);

        yield* await contentLikeRepo.like(userId, postId);
        return ok(undefined);
      });
    },

    /** Removing a like that isn't there changes nothing. */
    async unlikePost(postId: number, userId: number): Promise<Result<void, PostNotFound>> {
      return safeTry(async function* () {
        yield* await findReadable(postId, userId);

        await contentLikeRepo.unlike(userId, postId);
        return ok(undefined);
      });
    },

    /** For the rows that belong to a post, such as its comments, which only its readers see. */
    async checkPostReadable(
      postId: number,
      viewerId: number
    ): Promise<Result<void, PostNotFound>> {
      const readable = await findReadable(postId, viewerId);
      return readable.map(() => undefined);
    },

    /** The author's posts that the viewer may read, and that match the filters. */
    async getPostsBy(
      authorId: number,
      viewerId: number,
      wallPage: WallPage
    ): Promise<Result<Wall, UserNotFound>> {
      return safeTry(async function* () {
        yield* await userService.getUserBy(authorId);

        // One more than the page, to tell whether there's a next one.
        const found = yield* await postRepo.findPosts({
          viewerId,
          authorId,
          match: wallPage.match,
          visibilities: wallPage.visibilities,
          isRepost: isRepostOfType(wallPage.type),
          beforePostId: wallPage.before,
          limit: wallPage.limit + 1,
        });
        const page = toPage(found, wallPage.limit);

        return ok({ posts: page.items, nextBefore: page.next });
      });
    },

    /** How many of the user's posts that the viewer may read each tag and each book would list. */
    async countUserPosts(
      userId: number,
      viewerId: number,
      wallFilters: WallFilters
    ): Promise<Result<WallCounts, UserNotFound>> {
      return safeTry(async function* () {
        yield* await userService.getUserBy(userId);

        const counts = yield* await postRepo.countWallPosts({
          viewerId,
          authorId: userId,
          match: wallFilters.match,
          visibilities: wallFilters.visibilities,
          isRepost: isRepostOfType(wallFilters.type),
        });
        return ok(counts);
      });
    },

    /**
     * The public posts and reposts of the users the viewer follows, and those for their
     * followers, the newest first.
     */
    async getFollowingFeedBy(
      viewerId: number,
      feedPage: FollowingFeedPage
    ): Promise<Result<FollowingFeed, never>> {
      return safeTry(async function* () {
        // One more than the page, to tell whether there's a next one.
        const found = yield* await postRepo.findPosts({
          viewerId,
          followerId: viewerId,
          match: feedPage.match,
          publishedSince: periodStart(feedPage.period, new Date()),
          beforePostId: feedPage.before,
          limit: feedPage.limit + 1,
        });
        const page = toPage(found, feedPage.limit);

        return ok({ posts: page.items, nextBefore: page.next });
      });
    },

    /**
     * Every user's public posts, the ones that draw the most attention first. The first page
     * counts the places up to now; the next ones up to the first page's `rankedAt`.
     */
    async getTrendingFeedBy(
      viewerId: number,
      feedPage: TrendingFeedPage
    ): Promise<Result<TrendingFeed, never>> {
      const rankedAt = feedPage.rankedAt ?? new Date();
      return safeTry(async function* () {
        // One more than the page, to tell whether there's a next one.
        const found = yield* await postRepo.findTrendingPosts({
          viewerId,
          match: feedPage.match,
          publishedSince: periodStart(feedPage.period, rankedAt),
          rankedAt,
          offset: feedPage.offset,
          limit: feedPage.limit + 1,
        });
        const page = toOffsetPage(found, feedPage.offset, feedPage.limit);

        return ok({ posts: page.items, rankedAt, nextOffset: page.nextOffset });
      });
    },
  };

  /** A post that the viewer may not read isn't found, so that its existence isn't told. */
  async function findReadable(
    postId: number,
    viewerId: number
  ): Promise<Result<PostForPermissionCheck, PostNotFound>> {
    const found = await postRepo.findPostForPermissionCheck(postId, viewerId);
    const post = found.unwrapOr(undefined);
    return post?.isReadableByViewer ? ok(post) : err(POST_NOT_FOUND);
  }

  async function findChangeable(
    postId: number,
    editorId: number
  ): Promise<Result<PostForPermissionCheck, PostNotFound | NotPostAuthor>> {
    return safeTry(async function* () {
      const post = yield* await findReadable(postId, editorId);
      if (post.authorId !== editorId) return err(NOT_POST_AUTHOR);
      return ok(post);
    });
  }

  /** A cover is one of the author's own images. */
  async function findCover(
    coverImageId: string | null,
    authorId: number
  ): Promise<Result<OwnedImage | null, UnknownImage | ImageServiceUnavailable>> {
    if (coverImageId === null) return ok(null);
    return imageService.getOwnImageBy(coverImageId, authorId);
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

  /** The changes as a post stores them: its book by id, its tags by their ids, and its cover. */
  async function findFieldChanges(
    changes: PostChanges,
    editorId: number
  ): Promise<Result<Partial<PostFields>, DraftError | ImageServiceUnavailable>> {
    return safeTry(async function* () {
      const fieldChanges: Partial<PostFields> = {};
      if (changes.visibility !== undefined) fieldChanges.visibility = changes.visibility;
      if (changes.title !== undefined) fieldChanges.title = changes.title;
      if (changes.summary !== undefined) fieldChanges.summary = changes.summary;
      if (changes.body !== undefined) fieldChanges.body = changes.body;
      if (changes.coverImageId !== undefined) {
        fieldChanges.cover = yield* await findCover(changes.coverImageId, editorId);
      }
      if (changes.bookKey !== undefined) {
        fieldChanges.bookId = yield* await findBookId(changes.bookKey);
      }
      if (changes.tags !== undefined) {
        const tags = yield* await tagService.findOrCreateTags(changes.tags);
        fieldChanges.tagIds = tags.map((tag) => tag.id);
      }
      return ok(fieldChanges);
    });
  }

  async function findBookId(bookKey: string | null): Promise<Result<number | null, UnknownBook>> {
    if (bookKey === null) return ok(null);
    return bookService.getBookIdBy(bookKey);
  }

  async function findPublishedPost(
    authorId: number,
    idempotencyKey: string
  ): Promise<Post | undefined> {
    const found = await postRepo.findPostIdByIdempotencyKey(authorId, idempotencyKey);
    const postId = found.unwrapOr(undefined);
    return postId === undefined ? undefined : readWrittenPost(postId, authorId);
  }

  /** The author may read their own post, whatever its visibility. */
  async function readWrittenPost(postId: number, authorId: number): Promise<Post> {
    const found = await postRepo.findPosts({ viewerId: authorId, postIds: [postId] });
    const post = found.unwrapOr([]).at(0);
    if (post === undefined) throw new Error(`Post ${postId} is gone right after it was written`);
    return post;
  }
}

export type PostDeps = {
  postRepo: Pick<
    ReturnType<typeof createPostRepo>,
    | 'create'
    | 'update'
    | 'delete'
    | 'findPostForPermissionCheck'
    | 'findPostIdByIdempotencyKey'
    | 'findPosts'
    | 'findTrendingPosts'
    | 'countWallPosts'
  >;
  userService: Pick<UserService, 'getUserBy'>;
  tagService: Pick<TagService, 'findOrCreateTags'>;
  imageService: Pick<ImageService, 'getOwnImageBy' | 'deleteImage'>;
  bookService: Pick<BookService, 'getBookIdBy'>;
  contentLikeRepo: Pick<ReturnType<typeof createContentLikeRepo>, 'like' | 'unlike'>;
};

export type PostService = ReturnType<typeof createPostService>;
