import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  BookArea,
  BookRecommendation,
  CountBooksError,
  CountBooksResponse,
  RecommendBooksError,
  RefreshError,
  SearchBooksError,
  SearchBooksResponse,
} from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { useAuth } from '~/features/auth/auth-provider';
import {
  bookListPath,
  BOOKS_PER_PAGE,
  readBookListAddress,
  toCountParams,
  toListParams,
  toSearchParams,
  type BookListAddress,
  type FilterName,
  type Sort,
} from './book-list-address';
import { fetchBookCounts, fetchBookList, fetchRecommendations } from './library.data';

type LibraryFailure =
  | SearchBooksError
  | CountBooksError
  | RecommendBooksError
  | RefreshError
  | CallError;

/** What a part of a page shows while its data loads, once it's there, or when it failed. */
export type Loaded<T> =
  | { status: 'loading' }
  | { status: 'loaded'; data: T }
  | { status: 'failed'; message: string };

/** How many recommended books Discover shows. */
const RECOMMENDED_COUNT = 4;

const SESSION_ENDED = 'Your session has ended. Log out and log in again to see the library.';

/** The recommendations of the signed-in user, and the areas with their best rated books. */
export function useDiscover() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const viewerId = user?.id;
  // The recommendations are the viewer's own, so the viewer is in their key.
  const recommendations = useQuery<BookRecommendation[], LibraryFailure>({
    queryKey: ['recommendations', viewerId, RECOMMENDED_COUNT],
    queryFn:
      viewerId === undefined
        ? skipToken
        : () => unwrapOrThrow(withFreshAccessToken(() => fetchRecommendations(RECOMMENDED_COUNT))),
  });
  const counts = useQuery<CountBooksResponse, LibraryFailure>({
    queryKey: ['book-counts', {}],
    queryFn:
      viewerId === undefined
        ? skipToken
        : () => unwrapOrThrow(withFreshAccessToken(() => fetchBookCounts({}))),
  });

  return {
    recommendedBooks: toLoaded(
      recommendations,
      (found) => found.map((recommendation) => recommendation.book)
    ),
    areas: toLoaded(counts, (found) => found.areas),
    search,
  };

  function search(query: string, area: BookArea | undefined) {
    navigate(bookListPath({ query: query.trim(), area }));
  }
}

/** The list at /books: what its address asks for, a page of books, and the tags to filter by. */
export function useBookList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const isSignedIn = user !== undefined;
  const address = readBookListAddress(searchParams);
  const listParams = toListParams(address);
  const countParams = toCountParams(address);
  const list = useQuery<SearchBooksResponse, LibraryFailure>({
    queryKey: ['books', listParams],
    queryFn: isSignedIn
      ? () => unwrapOrThrow(withFreshAccessToken(() => fetchBookList(listParams)))
      : skipToken,
    // The page keeps showing the last books while the next page or filter loads.
    placeholderData: keepPreviousData,
  });
  const counts = useQuery<CountBooksResponse, LibraryFailure>({
    queryKey: ['book-counts', countParams],
    queryFn: isSignedIn
      ? () => unwrapOrThrow(withFreshAccessToken(() => fetchBookCounts(countParams)))
      : skipToken,
    placeholderData: keepPreviousData,
  });
  const pageCount = list.data ? Math.max(1, Math.ceil(list.data.total / BOOKS_PER_PAGE)) : 1;

  return {
    address,
    books: toLoaded(list, (found) => found),
    tagCounts: counts.data?.tags ?? [],
    pageCount,
    search,
    chooseFilter,
    addTag,
    removeTag,
    chooseSort,
    goToPage,
  };

  function show(changes: Partial<BookListAddress>) {
    // Any change but a page's starts again from the first page.
    setSearchParams(toSearchParams({ ...address, page: 1, ...changes }));
  }

  function search(query: string, area: BookArea | undefined) {
    show({ query: query.trim(), area });
  }

  function chooseFilter(name: FilterName, choice: string | undefined) {
    const filters = { ...address.filters };
    if (choice === undefined) delete filters[name];
    else filters[name] = choice;
    show({ filters });
  }

  function addTag(tagId: number) {
    if (!address.tagIds.includes(tagId)) show({ tagIds: [...address.tagIds, tagId] });
  }

  function removeTag(tagId: number) {
    show({ tagIds: address.tagIds.filter((id) => id !== tagId) });
  }

  function chooseSort(sort: Sort | undefined) {
    show({ sort });
  }

  function goToPage(page: number) {
    show({ page });
  }
}

function toLoaded<T, R>(
  query: { data: T | undefined; error: LibraryFailure | null; isError: boolean },
  pick: (data: T) => R
): Loaded<R> {
  if (query.data !== undefined) return { status: 'loaded', data: pick(query.data) };
  if (query.isError && query.error) {
    return { status: 'failed', message: failureMessage(query.error) };
  }
  return { status: 'loading' };
}

function failureMessage(error: LibraryFailure): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return SESSION_ENDED;
    case 'INVALID_QUERY':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}
