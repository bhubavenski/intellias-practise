import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import { listUserPosts, type ListUserPostsError, type Post } from '~/api/generated';

export function fetchUserPosts(
  userId: number
): ResultAsync<Post[], ListUserPostsError | CallError> {
  return send(listUserPosts({ path: { id: userId } }))
    .andThen(toResult)
    .map(({ posts }) => posts);
}
