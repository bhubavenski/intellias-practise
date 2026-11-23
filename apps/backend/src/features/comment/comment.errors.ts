import type { InvalidRef } from '../../lib/repo/index.ts';
import { POST_NOT_FOUND, type PostNotFound } from '../post/post.errors.ts';
import { USER_NOT_FOUND, type UserNotFound } from '../user/user.errors.ts';

export const COMMENT_NOT_FOUND: CommentNotFound = { type: 'COMMENT_NOT_FOUND' };

export const NOT_COMMENT_AUTHOR: NotCommentAuthor = { type: 'NOT_COMMENT_AUTHOR' };

export const UNKNOWN_COMMENT: UnknownComment = { type: 'UNKNOWN_COMMENT' };

export const REPLY_TO_REPLY: ReplyToReply = { type: 'REPLY_TO_REPLY' };

/** What a failed insert of a comment means, by the key that its foreign key is on. */
export function toWriteError(error: InvalidRef): PostNotFound | UnknownComment | UserNotFound {
  // The author was deleted after their token was issued.
  if (error.key === 'authorId') return USER_NOT_FOUND;
  // The post was deleted after it was read.
  if (error.key === 'contentId') return POST_NOT_FOUND;
  // The comment replied to was deleted after it was read.
  if (error.key === 'parentCommentId') return UNKNOWN_COMMENT;
  throw new Error('Unexpected failure to write a comment', { cause: error });
}

/** What a failed like means, by the key that its foreign key is on. */
export function toLikeError(error: InvalidRef): UserNotFound | CommentNotFound {
  // The user was deleted after their token was issued.
  if (error.key === 'userId') return USER_NOT_FOUND;
  // The comment was deleted after it was read.
  if (error.key === 'commentId') return COMMENT_NOT_FOUND;
  throw new Error('Unexpected failure to like a comment', { cause: error });
}

export type CommentNotFound = { type: 'COMMENT_NOT_FOUND' };

export type NotCommentAuthor = { type: 'NOT_COMMENT_AUTHOR' };

export type UnknownComment = { type: 'UNKNOWN_COMMENT' };

export type ReplyToReply = { type: 'REPLY_TO_REPLY' };
