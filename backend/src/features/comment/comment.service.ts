import { err, ok, safeTry, type Result } from 'neverthrow';
import { toPage } from '../../lib/page.ts';
import type { InvalidRef } from '../../lib/repo/index.ts';
import type { PostNotFound, PostService } from '../post/index.ts';
import type { UserNotFound } from '../user/index.ts';
import type { commentLikeRepo } from './comment-like.repo.ts';
import type { commentRepo } from './comment.repo.ts';
import type {
  Comment,
  CommentDraft,
  CommentEdit,
  CommentPage,
  CommentPlacement,
} from './comment.schemas.ts';

export type CommentNotFound = { type: 'COMMENT_NOT_FOUND' };

export type NotCommentAuthor = { type: 'NOT_COMMENT_AUTHOR' };

export type UnknownComment = { type: 'UNKNOWN_COMMENT' };

export type ReplyToReply = { type: 'REPLY_TO_REPLY' };

export type Comments = { comments: Comment[]; nextAfter: number | null };

export type CommentDeps = {
  commentRepo: Pick<
    typeof commentRepo,
    'create' | 'findPlacement' | 'findAuthorId' | 'findComments' | 'updateText' | 'delete'
  >;
  commentLikeRepo: Pick<typeof commentLikeRepo, 'like' | 'unlike'>;
  postService: Pick<PostService, 'checkPostReadable'>;
};

const COMMENT_NOT_FOUND: CommentNotFound = { type: 'COMMENT_NOT_FOUND' };
const NOT_COMMENT_AUTHOR: NotCommentAuthor = { type: 'NOT_COMMENT_AUTHOR' };
const UNKNOWN_COMMENT: UnknownComment = { type: 'UNKNOWN_COMMENT' };
const REPLY_TO_REPLY: ReplyToReply = { type: 'REPLY_TO_REPLY' };
const POST_NOT_FOUND: PostNotFound = { type: 'POST_NOT_FOUND' };
const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };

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

        const deleted = await commentRepo.delete(commentId);
        // Nothing keeps a comment from being deleted: what points to it goes with it.
        if (deleted.isErr()) {
          throw new Error('A comment could not be deleted', { cause: deleted.error });
        }
        return ok(undefined);
      });
    },

    async listComments(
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

    async listReplies(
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

        const unliked = await commentLikeRepo.unlike(userId, commentId);
        // Nothing references a like.
        if (unliked.isErr()) {
          throw new Error('A like could not be removed', { cause: unliked.error });
        }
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

/** What a failed insert of a comment means, by the key that its foreign key is on. */
function toWriteError(error: InvalidRef): PostNotFound | UnknownComment | UserNotFound {
  // The author was deleted after their token was issued.
  if (error.key === 'authorId') return USER_NOT_FOUND;
  // The post was deleted after it was read.
  if (error.key === 'contentId') return POST_NOT_FOUND;
  // The comment replied to was deleted after it was read.
  if (error.key === 'parentCommentId') return UNKNOWN_COMMENT;
  throw new Error('Unexpected failure to write a comment', { cause: error });
}

/** What a failed like means, by the key that its foreign key is on. */
function toLikeError(error: InvalidRef): UserNotFound | CommentNotFound {
  // The user was deleted after their token was issued.
  if (error.key === 'userId') return USER_NOT_FOUND;
  // The comment was deleted after it was read.
  if (error.key === 'commentId') return COMMENT_NOT_FOUND;
  throw new Error('Unexpected failure to like a comment', { cause: error });
}
