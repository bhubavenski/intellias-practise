import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  deleteBookReview,
  getBook,
  listBookReviews,
  saveBookReview,
  type BookDetails,
  type BookReview,
  type BookReviewDraft,
  type DeleteBookReviewError,
  type GetBookError,
  type ListBookReviewsError,
  type ListBookReviewsResponse,
  type SaveBookReviewError,
} from '~/api/generated';

export function fetchBook(
  openLibraryKey: string
): ResultAsync<BookDetails, GetBookError | CallError> {
  return send(getBook({ path: { openLibraryKey } }))
    .andThen(toResult)
    .map(({ book }) => book);
}

/** A page of the book's reviews, the newest first, older than the review `before`. */
export function fetchBookReviews(
  openLibraryKey: string,
  before: number | undefined
): ResultAsync<ListBookReviewsResponse, ListBookReviewsError | CallError> {
  return send(listBookReviews({ path: { openLibraryKey }, query: { before } })).andThen(toResult);
}

export function writeBookReview(
  openLibraryKey: string,
  draft: BookReviewDraft
): ResultAsync<BookReview, SaveBookReviewError | CallError> {
  return send(saveBookReview({ path: { openLibraryKey }, body: draft }))
    .andThen(toResult)
    .map(({ review }) => review);
}

export function removeBookReview(
  openLibraryKey: string
): ResultAsync<void, DeleteBookReviewError | CallError> {
  return send(deleteBookReview({ path: { openLibraryKey } })).andThen(toResult);
}
