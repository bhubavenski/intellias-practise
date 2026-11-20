import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  createComment,
  deleteComment,
  likeComment,
  listComments,
  listReplies,
  replaceComment,
  unlikeComment,
  type Comment,
  type CreateCommentError,
  type DeleteCommentError,
  type LikeCommentError,
  type ListCommentsError,
  type ListRepliesError,
  type ReplaceCommentError,
  type UnlikeCommentError,
} from '~/api/generated';

export type CommentsPage = { comments: Comment[]; nextAfter: number | null };

export type CommentDraft = { text: string; parentCommentId: number | null };

export function fetchComments(
  postId: number,
  after: number | undefined
): ResultAsync<CommentsPage, ListCommentsError | CallError> {
  return send(listComments({ path: { id: postId }, query: { after } })).andThen(toResult);
}

export function fetchReplies(
  commentId: number,
  after: number | undefined
): ResultAsync<CommentsPage, ListRepliesError | CallError> {
  return send(listReplies({ path: { id: commentId }, query: { after } })).andThen(toResult);
}

export function addComment(
  postId: number,
  { text, parentCommentId }: CommentDraft
): ResultAsync<Comment, CreateCommentError | CallError> {
  return send(createComment({ path: { id: postId }, body: { text, parentCommentId } }))
    .andThen(toResult)
    .map(({ comment }) => comment);
}

export function editComment(
  commentId: number,
  text: string
): ResultAsync<Comment, ReplaceCommentError | CallError> {
  return send(replaceComment({ path: { id: commentId }, body: { text } }))
    .andThen(toResult)
    .map(({ comment }) => comment);
}

export function removeComment(
  commentId: number
): ResultAsync<void, DeleteCommentError | CallError> {
  return send(deleteComment({ path: { id: commentId } })).andThen(toResult);
}

export function setCommentLiked(
  commentId: number,
  isLiked: boolean
): ResultAsync<void, LikeCommentError | UnlikeCommentError | CallError> {
  const call = isLiked ? likeComment : unlikeComment;

  return send(call({ path: { id: commentId } })).andThen(toResult);
}
