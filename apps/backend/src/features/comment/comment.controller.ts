import Router from '@koa/router';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { getCurrentLogger } from '../../lib/middleware/global-logger.ts';
import { parseBody, type InvalidBody } from '../../lib/parse-body.ts';
import { parseQuery, type InvalidQuery } from '../../lib/parse-query.ts';
import { rowIdParamSchema } from '../../lib/row-id.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import { createAuthMiddleware, type AuthState } from '../auth/index.ts';
import { POST_NOT_FOUND } from '../post/post.errors.ts';
import { COMMENT_NOT_FOUND } from './comment.errors.ts';
import {
  commentDraftSchema,
  commentEditSchema,
  commentPageSchema,
  type Comment,
} from './comment.schemas.ts';
import type { CommentService } from './comment.service.ts';

type CommentError = InvalidBody | InvalidQuery | ServiceError<CommentService>;

const LOG_SOURCE = { file: 'comment.controller.ts' };

function sendCommentError(ctx: Context, error: CommentError) {
  switch (error.type) {
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_BODY', message: 'Invalid body', issues: error.issues };
      return;
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    case 'USER_NOT_FOUND':
      // The access token is valid, but its user was deleted after it was issued.
      ctx.status = 401;
      ctx.body = { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' };
      return;
    case 'POST_NOT_FOUND':
      ctx.status = 404;
      ctx.body = { code: 'POST_NOT_FOUND', message: 'Post not found' };
      return;
    case 'COMMENT_NOT_FOUND':
      ctx.status = 404;
      ctx.body = { code: 'COMMENT_NOT_FOUND', message: 'Comment not found' };
      return;
    case 'NOT_COMMENT_AUTHOR':
      ctx.status = 403;
      ctx.body = { code: 'NOT_COMMENT_AUTHOR', message: 'Only the author may change the comment' };
      return;
    case 'UNKNOWN_COMMENT':
      ctx.status = 422;
      ctx.body = { code: 'UNKNOWN_COMMENT', message: 'The post has no such comment' };
      return;
    case 'REPLY_TO_REPLY':
      ctx.status = 422;
      ctx.body = { code: 'REPLY_TO_REPLY', message: 'A reply can not be replied to' };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled comment error', { cause: unhandled });
    }
  }
}

/** Where the comment is, never its text. */
function logCommentWritten(message: string, comment: Comment) {
  const { logger, logContext } = getCurrentLogger();
  logger.info(message, {
    source: LOG_SOURCE,
    context: {
      ...logContext,
      commentId: comment.id,
      postId: comment.postId,
      parentCommentId: comment.parentCommentId,
    },
  });
}

function logCommentDeleted(commentId: number) {
  const { logger, logContext } = getCurrentLogger();
  logger.info('Comment deleted', { source: LOG_SOURCE, context: { ...logContext, commentId } });
}

export function createCommentRouter(
  commentService: CommentService,
  jwtSecret: string
): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.get('/posts/:id/comments', requireAuth, async (ctx) => {
    const postId = rowIdParamSchema.safeParse(ctx.params.id);
    // An id that can't be a post's is answered like an id nobody has.
    if (!postId.success) return sendCommentError(ctx, POST_NOT_FOUND);

    const logicResult = await safeTry(async function* () {
      const page = yield* parseQuery(ctx.query, commentPageSchema);
      return await commentService.getCommentsBy(postId.data, ctx.state.auth.userId, page);
    });

    logicResult.match(
      (comments) => {
        ctx.status = 200;
        ctx.body = comments;
      },
      (error) => sendCommentError(ctx, error)
    );
  });

  router.post('/posts/:id/comments', requireAuth, async (ctx) => {
    const postId = rowIdParamSchema.safeParse(ctx.params.id);
    if (!postId.success) return sendCommentError(ctx, POST_NOT_FOUND);

    const logicResult = await safeTry(async function* () {
      const draft = yield* parseBody(ctx.request.body, commentDraftSchema);
      return await commentService.createComment(postId.data, ctx.state.auth.userId, draft);
    });

    logicResult.match(
      (comment) => {
        logCommentWritten('Comment written', comment);
        ctx.status = 201;
        ctx.body = { comment };
      },
      (error) => sendCommentError(ctx, error)
    );
  });

  router.put('/comments/:id', requireAuth, async (ctx) => {
    const commentId = rowIdParamSchema.safeParse(ctx.params.id);
    if (!commentId.success) return sendCommentError(ctx, COMMENT_NOT_FOUND);

    const logicResult = await safeTry(async function* () {
      const edit = yield* parseBody(ctx.request.body, commentEditSchema);
      return await commentService.replaceComment(commentId.data, ctx.state.auth.userId, edit);
    });

    logicResult.match(
      (comment) => {
        logCommentWritten('Comment edited', comment);
        ctx.status = 200;
        ctx.body = { comment };
      },
      (error) => sendCommentError(ctx, error)
    );
  });

  router.delete('/comments/:id', requireAuth, async (ctx) => {
    const commentId = rowIdParamSchema.safeParse(ctx.params.id);
    if (!commentId.success) return sendCommentError(ctx, COMMENT_NOT_FOUND);

    const result = await commentService.deleteComment(commentId.data, ctx.state.auth.userId);

    result.match(
      () => {
        logCommentDeleted(commentId.data);
        ctx.status = 204;
      },
      (error) => sendCommentError(ctx, error)
    );
  });

  router.get('/comments/:id/replies', requireAuth, async (ctx) => {
    const commentId = rowIdParamSchema.safeParse(ctx.params.id);
    // An id that can't be a comment's is answered like an id nobody has.
    if (!commentId.success) return sendCommentError(ctx, COMMENT_NOT_FOUND);

    const logicResult = await safeTry(async function* () {
      const page = yield* parseQuery(ctx.query, commentPageSchema);
      return await commentService.getRepliesBy(commentId.data, ctx.state.auth.userId, page);
    });

    logicResult.match(
      (replies) => {
        ctx.status = 200;
        ctx.body = replies;
      },
      (error) => sendCommentError(ctx, error)
    );
  });

  router.put('/comments/:id/like', requireAuth, async (ctx) => {
    const commentId = rowIdParamSchema.safeParse(ctx.params.id);
    if (!commentId.success) return sendCommentError(ctx, COMMENT_NOT_FOUND);

    const result = await commentService.likeComment(commentId.data, ctx.state.auth.userId);

    result.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendCommentError(ctx, error)
    );
  });

  router.delete('/comments/:id/like', requireAuth, async (ctx) => {
    const commentId = rowIdParamSchema.safeParse(ctx.params.id);
    if (!commentId.success) return sendCommentError(ctx, COMMENT_NOT_FOUND);

    const result = await commentService.unlikeComment(commentId.data, ctx.state.auth.userId);

    result.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendCommentError(ctx, error)
    );
  });

  return router;
}
