import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  listUserPosts,
  type ListUserPostsData,
  type ListUserPostsError,
  type Post,
} from '~/api/generated';

/** The filters that a wall takes, without its pages. */
export type WallFilterParams = Omit<NonNullable<ListUserPostsData['query']>, 'before' | 'limit'>;

export function fetchUserPosts(
  userId: number,
  filters: WallFilterParams
): ResultAsync<Post[], ListUserPostsError | CallError> {
  return send(listUserPosts({ path: { id: userId }, query: filters }))
    .andThen(toResult)
    .map(({ posts }) => posts);
}
