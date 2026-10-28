import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  createPost,
  deletePost,
  getPost,
  likePost,
  replacePost,
  unlikePost,
  type CreatePostError,
  type DeletePostError,
  type GetPostError,
  type LikePostError,
  type NewPost,
  type Post,
  type PostDraft,
  type ReplacePostError,
  type UnlikePostError,
} from '~/api/generated';

/**
 * How long publishing or saving a post waits for an answer, after which it fails as NETWORK_ERROR
 * and can be sent again. A post sent again with the same Idempotency-Key isn't published twice.
 */
const ANSWER_TIMEOUT_MS = 30_000;

export function fetchPost(postId: number): ResultAsync<Post, GetPostError | CallError> {
  return send(getPost({ path: { id: postId } }))
    .andThen(toResult)
    .map(({ post }) => post);
}

/** `isReplayed` when an earlier request with the same idempotency key published the post. */
export type PublishedPost = { post: Post; isReplayed: boolean };

export function repostPost(
  postId: number,
  idempotencyKey: string
): ResultAsync<Post, CreatePostError | CallError> {
  return publishPost({ repostOfId: postId }, idempotencyKey).map(({ post }) => post);
}

export function setPostLiked(
  postId: number,
  isLiked: boolean
): ResultAsync<void, LikePostError | UnlikePostError | CallError> {
  const call = isLiked ? likePost : unlikePost;

  return send(call({ path: { id: postId } })).andThen(toResult);
}

export function publishPost(
  newPost: NewPost,
  idempotencyKey: string
): ResultAsync<PublishedPost, CreatePostError | CallError> {
  const headers = { 'Idempotency-Key': idempotencyKey };
  const signal = AbortSignal.timeout(ANSWER_TIMEOUT_MS);

  return send(createPost({ body: newPost, headers, signal })).andThen((result) => {
    const isReplayed = result.response.headers.get('Idempotent-Replayed') === 'true';
    return toResult(result).map(({ post }) => ({ post, isReplayed }));
  });
}

export function saveEditedPost(
  postId: number,
  draft: PostDraft
): ResultAsync<Post, ReplacePostError | CallError> {
  const signal = AbortSignal.timeout(ANSWER_TIMEOUT_MS);

  return send(replacePost({ path: { id: postId }, body: draft, signal }))
    .andThen(toResult)
    .map(({ post }) => post);
}

export function removePost(postId: number): ResultAsync<void, DeletePostError | CallError> {
  return send(deletePost({ path: { id: postId } })).andThen(toResult);
}
