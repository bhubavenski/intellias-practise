import {
  skipToken,
  useInfiniteQuery,
  useQueries,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Author, SearchUsersResponse, Tag, UserListItem } from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { useAuth } from '~/features/auth/auth-provider';
import { fetchAuthor } from '~/features/catalog/catalog.data';
import { useTagIdsByName } from '~/features/catalog/tag-ids-by-name.hook';
import { includesTagName, normalizeTagName } from '~/features/catalog/tag-names';
import {
  hasFilters,
  hasInterestsOrAuthors,
  readReaderListAddress,
  toSearchParams,
  type ReaderListAddress,
} from './reader-list-address';
import {
  readerListKey,
  readerListOptions,
  readerSearchErrorMessage,
  setFollowedInPages,
  type ReaderFilterParams,
  type ReaderMatch,
} from './readers.queries';

export type MatchedReaders =
  | { status: 'loading' }
  | { status: 'loaded'; users: UserListItem[]; hasMore: boolean; isLoadingMore: boolean }
  | { status: 'failed'; message: string };

const NO_READERS: MatchedReaders = {
  status: 'loaded',
  users: [],
  hasMore: false,
  isLoadingMore: false,
};

/**
 * The readers at /users that match the search and the filters of its address: first those with
 * every interest and author chosen, then, once they're all shown and asked for, those with some.
 */
export function useReaderList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const viewerId = user?.id;
  const isSignedIn = viewerId !== undefined;
  const address = readReaderListAddress(searchParams);
  const searchKey = toSearchParams(address).toString();
  const [partialOpenedFor, setPartialOpenedFor] = useState<string>();
  const { tagIds, hasUnknownTag } = useTagIdsByName(address.tagNames, isSignedIn);
  const authorNames = useAuthorNames(address.authorKeys, isSignedIn);
  const filters = tagIds ? toFilterParams(address, tagIds) : undefined;
  const canList = isSignedIn && filters !== undefined && !hasUnknownTag;
  const splitsMatches = hasInterestsOrAuthors(address);
  const isPartialOpen = splitsMatches && partialOpenedFor === searchKey;
  const exact = useReaderMatches(viewerId, filters, 'exact', canList);
  const partial = useReaderMatches(viewerId, filters, 'partial', canList && isPartialOpen);
  // No reader has an interest that the catalog doesn't.
  const exactMatches = hasUnknownTag ? NO_READERS : exact.matches;
  const partialMatches = hasUnknownTag ? NO_READERS : partial.matches;
  const hasAllExactMatches = exactMatches.status === 'loaded' && !exactMatches.hasMore;

  return {
    address,
    authorNames,
    isFiltered: hasFilters(address),
    splitsMatches,
    exact: exactMatches,
    partial: isPartialOpen ? partialMatches : undefined,
    canOpenPartial: splitsMatches && !isPartialOpen && hasAllExactMatches,
    loadMoreExact: exact.loadMore,
    loadMorePartial: partial.loadMore,
    openPartial,
    search,
    addTag,
    removeTag,
    addAuthor,
    removeAuthor,
    clearFilters,
  };

  function show(changes: Partial<ReaderListAddress>) {
    setSearchParams(toSearchParams({ ...address, ...changes }));
  }

  function openPartial() {
    setPartialOpenedFor(searchKey);
  }

  function search(query: string) {
    show({ query: query.trim() });
  }

  function addTag(tag: Tag) {
    if (!includesTagName(address.tagNames, tag.name)) {
      show({ tagNames: [...address.tagNames, tag.name] });
    }
  }

  function removeTag(name: string) {
    const normalized = normalizeTagName(name);
    const tagNames = address.tagNames.filter((tagName) => normalizeTagName(tagName) !== normalized);
    show({ tagNames });
  }

  function addAuthor(author: Author) {
    if (!address.authorKeys.includes(author.openLibraryKey)) {
      show({ authorKeys: [...address.authorKeys, author.openLibraryKey] });
    }
  }

  function removeAuthor(key: string) {
    show({ authorKeys: address.authorKeys.filter((authorKey) => authorKey !== key) });
  }

  function clearFilters() {
    show({ query: '', tagNames: [], authorKeys: [] });
  }
}

/**
 * Shows a reader followed or not in every list at once; the follow button calls it before the
 * API answers, and again the other way when the API refuses.
 */
export function useShowReaderFollowed() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return showFollowed;

  function showFollowed(userId: number, isFollowed: boolean) {
    queryClient.setQueriesData<InfiniteData<SearchUsersResponse, number>>(
      { queryKey: readerListKey(user?.id) },
      (data) => data && setFollowedInPages(data, userId, isFollowed)
    );
  }
}

function useReaderMatches(
  viewerId: number | undefined,
  filters: ReaderFilterParams | undefined,
  match: ReaderMatch,
  enabled: boolean
) {
  const list = useInfiniteQuery({
    ...readerListOptions(viewerId, filters ?? {}, match),
    enabled,
  });

  return { matches: toMatches(), loadMore };

  function toMatches(): MatchedReaders {
    if (list.data) {
      return {
        status: 'loaded',
        users: list.data.pages.flatMap((page) => page.users),
        hasMore: list.hasNextPage,
        isLoadingMore: list.isFetchingNextPage,
      };
    }
    if (list.error) return { status: 'failed', message: readerSearchErrorMessage(list.error) };
    return { status: 'loading' };
  }

  function loadMore() {
    if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
  }
}

/** The names of the authors that the address keeps by key, by key, once each is loaded. */
function useAuthorNames(authorKeys: string[], isSignedIn: boolean): Map<string, string> {
  const authorQueries = useQueries({
    queries: authorKeys.map((key) => ({
      queryKey: ['author', key],
      queryFn: isSignedIn
        ? () => unwrapOrThrow(withFreshAccessToken(() => fetchAuthor(key)))
        : skipToken,
    })),
  });
  const loaded = authorQueries.flatMap((query) => (query.data ? [query.data] : []));

  return new Map(loaded.map((author) => [author.openLibraryKey, author.name]));
}

function toFilterParams(address: ReaderListAddress, tagIds: number[]): ReaderFilterParams {
  const params: ReaderFilterParams = {};
  const query = address.query.trim();
  // The API takes a query of 2 characters or more.
  if (query.length >= 2) params.query = query;
  if (tagIds.length > 0) params.tagId = tagIds;
  if (address.authorKeys.length > 0) params.authorKey = address.authorKeys;
  return params;
}
