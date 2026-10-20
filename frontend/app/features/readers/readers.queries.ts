import { infiniteQueryOptions, type InfiniteData } from '@tanstack/react-query';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { RefreshError, SearchUsersError, SearchUsersResponse } from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchUsers, type UserSearchParams } from './readers.data';

export type ReaderSearchFailure = SearchUsersError | RefreshError | CallError;

export type ReaderMatch = NonNullable<UserSearchParams['match']>;

/** The filters of the search, without the match and the page. */
export type ReaderFilterParams = Omit<UserSearchParams, 'match' | 'offset' | 'limit'>;

export function readerListOptions(
  viewerId: number | undefined,
  filters: ReaderFilterParams,
  match: ReaderMatch
) {
  return infiniteQueryOptions<
    SearchUsersResponse,
    ReaderSearchFailure,
    InfiniteData<SearchUsersResponse, number>,
    readonly unknown[],
    number
  >({
    // A viewer is left out of their own list, so the key keeps two viewers' lists apart.
    queryKey: ['readers', viewerId, match, filters],
    queryFn: ({ pageParam }) =>
      unwrapOrThrow(withFreshAccessToken(() => fetchUsers({ ...filters, match, offset: pageParam }))),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
  });
}

export function readerSearchErrorMessage(error: ReaderSearchFailure): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return 'Your session has ended. Log out and log in again to find readers.';
    case 'INVALID_QUERY':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}
