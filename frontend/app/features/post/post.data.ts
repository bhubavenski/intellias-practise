import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  createPost,
  getPost,
  type CreatePostError,
  type GetPostError,
  type Post,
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
