import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  listFollowingFeed,
  listTrendingFeed,
  type ListFollowingFeedData,
  type ListFollowingFeedError,
  type ListFollowingFeedResponse,
  type ListTrendingFeedData,
  type ListTrendingFeedError,
  type ListTrendingFeedResponse,
} from '~/api/generated';

export type FollowingFeedParams = NonNullable<ListFollowingFeedData['query']>;

export type TrendingFeedParams = NonNullable<ListTrendingFeedData['query']>;

export function fetchFollowingFeed(
  params: FollowingFeedParams
): ResultAsync<ListFollowingFeedResponse, ListFollowingFeedError | CallError> {
  return send(listFollowingFeed({ query: params })).andThen(toResult);
}

export function fetchTrendingFeed(
  params: TrendingFeedParams
): ResultAsync<ListTrendingFeedResponse, ListTrendingFeedError | CallError> {
  return send(listTrendingFeed({ query: params })).andThen(toResult);
}
