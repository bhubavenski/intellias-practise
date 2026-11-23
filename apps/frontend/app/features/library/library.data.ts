import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  countBooks,
  recommendBooks,
  searchBooks,
  type BookRecommendation,
  type CountBooksData,
  type CountBooksError,
  type CountBooksResponse,
  type RecommendBooksError,
  type SearchBooksData,
  type SearchBooksError,
  type SearchBooksResponse,
} from '~/api/generated';

export function fetchBookList(
  params: BookListParams
): ResultAsync<SearchBooksResponse, SearchBooksError | CallError> {
  return send(searchBooks({ query: params })).andThen(toResult);
}

export function fetchBookCounts(
  params: BookCountParams
): ResultAsync<CountBooksResponse, CountBooksError | CallError> {
  return send(countBooks({ query: params })).andThen(toResult);
}

export function fetchRecommendations(
  limit: number
): ResultAsync<BookRecommendation[], RecommendBooksError | CallError> {
  return send(recommendBooks({ query: { limit } }))
    .andThen(toResult)
    .map(({ recommendations }) => recommendations);
}

/** The filters, the order and the page of `GET /books`. */
export type BookListParams = NonNullable<SearchBooksData['query']>;

export type BookCountParams = NonNullable<CountBooksData['query']>;
