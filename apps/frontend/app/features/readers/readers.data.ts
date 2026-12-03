import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  searchUsers,
  type SearchUsersData,
  type SearchUsersError,
  type SearchUsersResponse,
} from '~/api/generated';

export function fetchUsers(
  params: UserSearchParams
): ResultAsync<SearchUsersResponse, SearchUsersError | CallError> {
  return send(searchUsers({ query: params })).andThen(toResult);
}

export type UserSearchParams = NonNullable<SearchUsersData['query']>;
