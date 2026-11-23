import { err, ok, safeTry, type Result } from 'neverthrow';
import { toPage } from '../../lib/page.ts';
import type { PostNotFound, PostService } from '../post/index.ts';
import type { UserNotFound } from '../user/index.ts';
import type { createCommentLikeRepo } from './comment-like.repo.ts';
import {
  COMMENT_NOT_FOUND,
  NOT_COMMENT_AUTHOR,
  REPLY_TO_REPLY,
  toLikeError,
  toWriteError,
  UNKNOWN_COMMENT,
  type CommentNotFound,
  type NotCommentAuthor,
  type ReplyToReply,
  type UnknownComment,
} from './comment.errors.ts';
import type { createCommentRepo } from './comment.repo.ts';
import type {
  Comment,
  CommentDraft,
  CommentEdit,
  CommentPage,
  CommentPlacement,
  Comments,
} from './comment.schemas.ts';

export type CommentDeps = {
  commentRepo: Pick<
    ReturnType<typeof createCommentRepo>,
    'create' | 'findPlacement' | 'findAuthorId' | 'findComments' | 'updateText' | 'delete'
  >;
  commentLikeRepo: Pick<ReturnType<typeof createCommentLikeRepo>, 'like' | 'unlike'>;
  postService: Pick<PostService, 'checkPostReadable'>;
};

/** Only who may read a post sees, likes and writes its comments. */
export function createCommentService({ commentRepo, commentLikeRepo, postService }: CommentDeps) {
  return {
    /** A reply is to a comment on the same post, which isn't a reply itself. */
    async createComment(
      postId: number,
      authorId: number,
      { text, parentCommentId }: CommentDraft
    ): Promise<Result<Comment, PostNotFound | UnknownComment | ReplyToReply | UserNotFound>> {
      return safeTry(async function* () {
        yield* await postService.checkPostReadable(postId, authorId);
        if (parentCommentId !== null) yield* await checkParent(parentCommentId, postId);

        const created = await commentRepo.create({
          contentId: postId,
          authorId,
          parentCommentId,
          text,
        });
        if (created.isErr()) return err(toWriteError(created.error));

        const [comment] = yield* await commentRepo.findComments({
          viewerId: authorId,
          ids: [created.value],
        });
        if (comment === undefined) throw new Error('A comment is gone right after it was written');
        return ok(comment);
      });
    },

    async replaceComment(
      commentId: number,
      editorId: number,
      { text }: CommentEdit
    ): Promise<Result<Comment, CommentNotFound | NotCommentAuthor>> {
      return safeTry(async function* () {
        yield* await findChangeable(commentId, editorId);

        yield* await commentRepo.updateText(commentId, text);

        const [comment] = yield* await commentRepo.findComments({
          viewerId: editorId,
          ids: [commentId],
        });
        if (comment === undefined) throw new Error('A comment is gone right after it was edited');
        return ok(comment);
      });
    },

    /** Its replies and likes go with it. */
    async deleteComment(
      commentId: number,
      editorId: number
    ): Promise<Result<void, CommentNotFound | NotCommentAuthor>> {
      return safeTry(async function* () {
        yield* await findChangeable(commentId, editorId);

        // Nothing keeps a comment from being deleted: what points to it goes with it.
        await commentRepo.delete(commentId);
        return ok(undefined);
      });
    },

    async getCommentsBy(
      postId: number,
      viewerId: number,
      { after, limit }: CommentPage
    ): Promise<Result<Comments, PostNotFound>> {
      return safeTry(async function* () {
        yield* await postService.checkPostReadable(postId, viewerId);

        // One more than the page, to tell whether there's a next one.
        const found = yield* await commentRepo.findComments({
          viewerId,
          contentId: postId,
          parentCommentId: null,
          after,
          limit: limit + 1,
        });
        const page = toPage(found, limit);
        return ok({ comments: page.items, nextAfter: page.next });
      });
    },

    async getRepliesBy(
      commentId: number,
      viewerId: number,
      { after, limit }: CommentPage
    ): Promise<Result<Comments, CommentNotFound>> {
      return safeTry(async function* () {
        yield* await findReadable(commentId, viewerId);

        const found = yield* await commentRepo.findComments({
          viewerId,
          parentCommentId: commentId,
          after,
          limit: limit + 1,
        });
        const page = toPage(found, limit);
        return ok({ comments: page.items, nextAfter: page.next });
      });
    },

    /** Liking again changes nothing. */
    async likeComment(
      commentId: number,
      userId: number
    ): Promise<Result<void, CommentNotFound | UserNotFound>> {
      return safeTry(async function* () {
        yield* await findReadable(commentId, userId);

        const liked = await commentLikeRepo.like(userId, commentId);
        if (liked.isErr()) return err(toLikeError(liked.error));
        return ok(undefined);
      });
    },

    /** Removing a like that isn't there changes nothing. */
    async unlikeComment(commentId: number, userId: number): Promise<Result<void, CommentNotFound>> {
      return safeTry(async function* () {
        yield* await findReadable(commentId, userId);

        await commentLikeRepo.unlike(userId, commentId);
        return ok(undefined);
      });
    },
  };

  /** A comment on a post that the viewer can't read isn't found, as the post isn't. */
  async function findReadable(
    commentId: number,
    viewerId: number
  ): Promise<Result<CommentPlacement, CommentNotFound>> {
    const placement = (await commentRepo.findPlacement(commentId)).unwrapOr(undefined);
    if (placement === undefined) return err(COMMENT_NOT_FOUND);

    const readable = await postService.checkPostReadable(placement.contentId, viewerId);
    return readable.isOk() ? ok(placement) : err(COMMENT_NOT_FOUND);
  }

  async function findChangeable(
    commentId: number,
    editorId: number
  ): Promise<Result<void, CommentNotFound | NotCommentAuthor>> {
    return safeTry(async function* () {
      yield* await findReadable(commentId, editorId);

      const authorId = (await commentRepo.findAuthorId(commentId)).unwrapOr(undefined);
      if (authorId === undefined) return err(COMMENT_NOT_FOUND);
      if (authorId !== editorId) return err(NOT_COMMENT_AUTHOR);
      return ok(undefined);
    });
  }

  async function checkParent(
    parentCommentId: number,
    postId: number
  ): Promise<Result<void, UnknownComment | ReplyToReply>> {
    const parent = (await commentRepo.findPlacement(parentCommentId)).unwrapOr(undefined);
    if (parent === undefined || parent.contentId !== postId) return err(UNKNOWN_COMMENT);
    if (parent.parentCommentId !== null) return err(REPLY_TO_REPLY);
    return ok(undefined);
  }
}

export type CommentService = ReturnType<typeof createCommentService>;
