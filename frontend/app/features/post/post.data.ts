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

export function fetchPost(postId: number): ResultAsync<Post, GetPostError | CallError> {
  return send(getPost({ path: { id: postId } }))
    .andThen(toResult)
    .map(({ post }) => post);
}

export function repostPost(postId: number): ResultAsync<Post, CreatePostError | CallError> {
  return send(createPost({ body: { repostOfId: postId } }))
    .andThen(toResult)
    .map(({ post }) => post);
}

export function setPostLiked(
  postId: number,
  isLiked: boolean
): ResultAsync<void, LikePostError | UnlikePostError | CallError> {
  const call = isLiked ? likePost : unlikePost;

  return send(call({ path: { id: postId } })).andThen(toResult);
}

export function publishPost(newPost: NewPost): ResultAsync<Post, CreatePostError | CallError> {
  return send(createPost({ body: newPost }))
    .andThen(toResult)
    .map(({ post }) => post);
}

export function saveEditedPost(
  postId: number,
  draft: PostDraft
): ResultAsync<Post, ReplacePostError | CallError> {
  return send(replacePost({ path: { id: postId }, body: draft }))
    .andThen(toResult)
    .map(({ post }) => post);
}

export function removePost(postId: number): ResultAsync<void, DeletePostError | CallError> {
  return send(deletePost({ path: { id: postId } })).andThen(toResult);
}
