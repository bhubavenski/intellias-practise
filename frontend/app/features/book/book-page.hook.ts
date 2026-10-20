import {
  skipToken,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  BookReview,
  BookReviewDraft,
  DeleteBookReviewError,
  ListBookReviewsError,
  ListBookReviewsResponse,
  RefreshError,
  SaveBookReviewError,
} from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchBookReviews, removeBookReview, writeBookReview } from './book.data';
import { useBook } from './book.hook';

type ReviewFailure =
  | ListBookReviewsError
  | SaveBookReviewError
  | DeleteBookReviewError
  | RefreshError
  | CallError;

export type ReviewList = {
  status: 'loading' | 'loaded' | 'failed';
  reviews: BookReview[];
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => void;
};

const SESSION_ENDED = 'Your session has ended. Log out and log in again to review the book.';

/**
 * The book of `openLibraryKey` with its reviews, a page at a time, and the signed-in user's review
 * to write, change or delete. After a change, the book, its reviews and the library's lists load
 * again, since their scores changed.
 */
export function useBookPage(openLibraryKey: string | undefined) {
  const queryClient = useQueryClient();
  const bookState = useBook(openLibraryKey);
  const reviewPages = useInfiniteQuery<
    ListBookReviewsResponse,
    ReviewFailure,
    InfiniteData<ListBookReviewsResponse, number | undefined>,
    readonly unknown[],
    number | undefined
  >({
    queryKey: ['book-reviews', openLibraryKey],
    queryFn:
      openLibraryKey === undefined
        ? skipToken
        : ({ pageParam }) =>
            unwrapOrThrow(withFreshAccessToken(() => fetchBookReviews(openLibraryKey, pageParam))),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextBefore ?? undefined,
  });
  const saving = useMutation<BookReview, ReviewFailure, { key: string; draft: BookReviewDraft }>({
    mutationFn: ({ key, draft }) =>
      unwrapOrThrow(withFreshAccessToken(() => writeBookReview(key, draft))),
    onSuccess: reloadReviewedData,
    onError: notifyFailure,
  });
  const deleting = useMutation<void, ReviewFailure, string>({
    mutationFn: (key) => unwrapOrThrow(withFreshAccessToken(() => removeBookReview(key))),
    onSuccess: reloadReviewedData,
    onError: notifyFailure,
  });
  const reviews = toReviewList();

  useEffect(notifyListFailure, [reviewPages.errorUpdatedAt]);

  return {
    bookState,
    reviews,
    isSavingReview: saving.isPending || deleting.isPending,
    saveReview,
    deleteReview,
  };

  /** Resolves to whether the review was saved, so that the form closes only then. */
  async function saveReview(draft: BookReviewDraft): Promise<boolean> {
    if (openLibraryKey === undefined) return false;
    return saving.mutateAsync({ key: openLibraryKey, draft }).then(
      () => true,
      () => false
    );
  }

  async function deleteReview(): Promise<boolean> {
    if (openLibraryKey === undefined) return false;
    return deleting.mutateAsync(openLibraryKey).then(
      () => true,
      () => false
    );
  }

  async function reloadReviewedData() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['book', openLibraryKey] }),
      queryClient.invalidateQueries({ queryKey: ['book-reviews', openLibraryKey] }),
      queryClient.invalidateQueries({ queryKey: ['books'] }),
      queryClient.invalidateQueries({ queryKey: ['book-counts'] }),
      queryClient.invalidateQueries({ queryKey: ['recommendations'] }),
    ]);
  }

  function notifyFailure(error: ReviewFailure) {
    notify.error(reviewFailureMessage(error));
  }

  function notifyListFailure() {
    if (reviewPages.error) notify.error(reviewFailureMessage(reviewPages.error));
  }

  function toReviewList(): ReviewList {
    return {
      status: reviewListStatus(),
      reviews: reviewPages.data?.pages.flatMap((page) => page.reviews) ?? [],
      hasMore: reviewPages.hasNextPage,
      isLoadingMore: reviewPages.isFetchingNextPage,
      loadMore,
    };
  }

  function reviewListStatus(): ReviewList['status'] {
    if (reviewPages.data) return 'loaded';
    return reviewPages.isError ? 'failed' : 'loading';
  }

  function loadMore() {
    void reviewPages.fetchNextPage();
  }
}

function reviewFailureMessage(error: ReviewFailure): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'BOOK_NOT_FOUND':
      return "This book isn't in the catalog any more.";
    case 'INVALID_BODY':
      return 'Choose an overall score, and write up to 2000 characters.';
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return SESSION_ENDED;
    case 'INVALID_QUERY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}
