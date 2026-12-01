import Router from '@koa/router';
import {
  createAuthMiddleware,
  getCurrentLogger,
  parseBody,
  parseHeaders,
  parseQuery,
  type AuthState,
  type InvalidBody,
  type InvalidHeaders,
  type InvalidQuery,
  type ServiceError,
} from '@library-community/service-lib';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { rowIdParamSchema } from '../../lib/row-id.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { POST_NOT_FOUND } from './post.errors.ts';
import {
  followingFeedQuerySchema,
  MISSING_TITLE_MESSAGE,
  newPostHeadersSchema,
  newPostSchema,
  postChangesSchema,
  trendingFeedQuerySchema,
  wallCountsQuerySchema,
  wallQuerySchema,
  type Post,
} from './post.schemas.ts';
import type { PostService } from './post.service.ts';

const LOG_SOURCE = { file: 'post.controller.ts' };

function sendPostError(ctx: Context, error: PostError) {
  switch (error.type) {
    case 'INVALID_HEADERS':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_HEADERS', message: 'Invalid headers', issues: error.issues };
      return;
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_BODY', message: 'Invalid body', issues: error.issues };
      return;
    case 'MISSING_TITLE':
      // The same answer as a new post without a title gets from the schema.
      ctx.status = 400;
      ctx.body = {
        code: 'INVALID_BODY',
        message: 'Invalid body',
        issues: [{ code: 'custom', path: ['title'], message: MISSING_TITLE_MESSAGE }],
      };
      return;
    case 'USER_NOT_FOUND':
      // The access token is valid, but its user was deleted after it was issued.
      ctx.status = 401;
      ctx.body = { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' };
      return;
    case 'NOT_POST_AUTHOR':
      ctx.status = 403;
      ctx.body = { code: 'NOT_POST_AUTHOR', message: 'Only the author may change the post' };
      return;
    case 'POST_NOT_FOUND':
      ctx.status = 404;
      ctx.body = { code: 'POST_NOT_FOUND', message: 'Post not found' };
      return;
    case 'IMAGE_IN_USE':
      ctx.status = 409;
      ctx.body = { code: 'IMAGE_IN_USE', message: 'The image is the cover of another post' };
      return;
    case 'UNKNOWN_IMAGE':
      ctx.status = 422;
      ctx.body = { code: 'UNKNOWN_IMAGE', message: 'The cover is not one of your images' };
      return;
    case 'UNKNOWN_POST':
      ctx.status = 422;
      ctx.body = { code: 'UNKNOWN_POST', message: 'There is no such post to repost' };
      return;
    case 'NOT_REPOSTABLE':
      ctx.status = 422;
      ctx.body = {
        code: 'NOT_REPOSTABLE',
        message: "A private post, or a repost of a post that's gone or hidden, can't be reposted",
      };
      return;
    case 'UNKNOWN_BOOK':
      ctx.status = 422;
      ctx.body = { code: 'UNKNOWN_BOOK', message: 'The catalog has no such book' };
      return;
    case 'IMAGE_SERVICE_UNAVAILABLE':
      ctx.status = 503;
      ctx.body = {
        code: 'IMAGE_SERVICE_UNAVAILABLE',
        message: 'The images cannot be checked right now. Try again later.',
      };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled post error', { cause: unhandled });
    }
  }
}

function sendWallError(ctx: Context, error: WallError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    case 'USER_NOT_FOUND':
      ctx.status = 404;
      ctx.body = { code: 'USER_NOT_FOUND', message: 'User not found' };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled wall error', { cause: unhandled });
    }
  }
}

function sendFeedError(ctx: Context, error: FeedError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled feed error', { cause: unhandled });
    }
  }
}

/** What the post holds, never its text. */
function logPostWritten(message: string, post: Post) {
  const { logger, logContext } = getCurrentLogger();
  logger.info(message, {
    source: LOG_SOURCE,
    context: {
      ...logContext,
      postId: post.id,
      visibility: post.visibility,
      hasCover: post.coverImage !== null,
      bookKey: post.book?.openLibraryKey,
      isRepost: post.isRepost,
      tagCount: post.tags.length,
    },
  });
}

function logPostDeleted(postId: number) {
  const { logger, logContext } = getCurrentLogger();
  logger.info('Post deleted', { source: LOG_SOURCE, context: { ...logContext, postId } });
}

export function createPostRouter(postService: PostService, jwtPublicKey: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtPublicKey);

  router.post('/posts', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const headers = yield* parseHeaders(ctx.headers, newPostHeadersSchema);
      const newPost = yield* parseBody(ctx.request.body, newPostSchema);
      return await postService.createPost(
        ctx.state.auth.userId,
        headers['idempotency-key'],
        newPost
      );
    });

    logicResult.match(
      ({ post, isReplayed }) => {
        if (isReplayed) {
          logPostWritten('Post published before, by a request with the same key', post);
          ctx.set('Idempotent-Replayed', 'true');
        } else {
          logPostWritten('Post published', post);
        }
        ctx.status = 201;
        ctx.body = { post };
      },
      (error) => sendPostError(ctx, error)
    );
  });

  router.get('/posts/:id', requireAuth, async (ctx) => {
    const id = rowIdParamSchema.safeParse(ctx.params.id);
    // An id that can't be a post's is answered like an id nobody has.
    if (!id.success) return sendPostError(ctx, POST_NOT_FOUND);

    const result = await postService.getPostBy(id.data, ctx.state.auth.userId);

    result.match(
      (post) => {
        ctx.status = 200;
        ctx.body = { post };
      },
      (error) => sendPostError(ctx, error)
    );
  });

  router.patch('/posts/:id', requireAuth, async (ctx) => {
    const id = rowIdParamSchema.safeParse(ctx.params.id);
    if (!id.success) return sendPostError(ctx, POST_NOT_FOUND);

    const logicResult = await safeTry(async function* () {
      const changes = yield* parseBody(ctx.request.body, postChangesSchema);
      return await postService.changePost(id.data, ctx.state.auth.userId, changes);
    });

    logicResult.match(
      (post) => {
        logPostWritten('Post edited', post);
        ctx.status = 200;
        ctx.body = { post };
      },
      (error) => sendPostError(ctx, error)
    );
  });

  router.delete('/posts/:id', requireAuth, async (ctx) => {
    const id = rowIdParamSchema.safeParse(ctx.params.id);
    if (!id.success) return sendPostError(ctx, POST_NOT_FOUND);

    const result = await postService.deletePost(id.data, ctx.state.auth.userId);

    result.match(
      () => {
        logPostDeleted(id.data);
        ctx.status = 204;
      },
      (error) => sendPostError(ctx, error)
    );
  });

  router.put('/posts/:id/like', requireAuth, async (ctx) => {
    const id = rowIdParamSchema.safeParse(ctx.params.id);
    if (!id.success) return sendPostError(ctx, POST_NOT_FOUND);

    const result = await postService.likePost(id.data, ctx.state.auth.userId);

    result.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendPostError(ctx, error)
    );
  });

  router.delete('/posts/:id/like', requireAuth, async (ctx) => {
    const id = rowIdParamSchema.safeParse(ctx.params.id);
    if (!id.success) return sendPostError(ctx, POST_NOT_FOUND);

    const result = await postService.unlikePost(id.data, ctx.state.auth.userId);

    result.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendPostError(ctx, error)
    );
  });

  router.get('/users/:id/posts', requireAuth, async (ctx) => {
    const userId = rowIdParamSchema.safeParse(ctx.params.id);
    // An id that can't be a user's is answered like an id nobody has.
    if (!userId.success) return sendWallError(ctx, USER_NOT_FOUND);

    const logicResult = await safeTry(async function* () {
      const page = yield* parseQuery(ctx.query, wallQuerySchema);
      return await postService.getPostsBy(userId.data, ctx.state.auth.userId, page);
    });

    logicResult.match(
      (wall) => {
        ctx.status = 200;
        ctx.body = wall;
      },
      (error) => sendWallError(ctx, error)
    );
  });

  router.get('/users/:id/posts/counts', requireAuth, async (ctx) => {
    const userId = rowIdParamSchema.safeParse(ctx.params.id);
    // An id that can't be a user's is answered like an id nobody has.
    if (!userId.success) return sendWallError(ctx, USER_NOT_FOUND);

    const logicResult = await safeTry(async function* () {
      const filters = yield* parseQuery(ctx.query, wallCountsQuerySchema);
      return await postService.countUserPosts(userId.data, ctx.state.auth.userId, filters);
    });

    logicResult.match(
      (counts) => {
        ctx.status = 200;
        ctx.body = counts;
      },
      (error) => sendWallError(ctx, error)
    );
  });

  router.get('/feed/following', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const page = yield* parseQuery(ctx.query, followingFeedQuerySchema);
      return await postService.getFollowingFeedBy(ctx.state.auth.userId, page);
    });

    logicResult.match(
      (feed) => {
        ctx.status = 200;
        ctx.body = feed;
      },
      (error) => sendFeedError(ctx, error)
    );
  });

  router.get('/feed/trending', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const page = yield* parseQuery(ctx.query, trendingFeedQuerySchema);
      return await postService.getTrendingFeedBy(ctx.state.auth.userId, page);
    });

    logicResult.match(
      (feed) => {
        ctx.status = 200;
        ctx.body = feed;
      },
      (error) => sendFeedError(ctx, error)
    );
  });

  return router;
}

type PostError =
  | InvalidHeaders
  | InvalidBody
  | ServiceError<
      Pick<
        PostService,
        'createPost' | 'getPostBy' | 'changePost' | 'deletePost' | 'likePost' | 'unlikePost'
      >
    >;

type WallError =
  | InvalidQuery
  | ServiceError<Pick<PostService, 'getPostsBy' | 'countUserPosts'>>;

type FeedError =
  | InvalidQuery
  | ServiceError<Pick<PostService, 'getFollowingFeedBy' | 'getTrendingFeedBy'>>;
