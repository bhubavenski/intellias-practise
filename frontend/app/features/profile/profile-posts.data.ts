import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  countUserPosts,
  listUserPosts,
  type CountUserPostsError,
  type CountUserPostsResponse,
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

export function fetchUserPostCounts(
  userId: number,
  filters: WallFilterParams
): ResultAsync<CountUserPostsResponse, CountUserPostsError | CallError> {
  return send(countUserPosts({ path: { id: userId }, query: filters })).andThen(toResult);
}
