import { skipToken, useQuery } from '@tanstack/react-query';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { BookDetails, GetBookError, RefreshError } from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchBook } from './book.data';

const SESSION_ENDED = 'Your session has ended. Log out and log in again to see the book.';

/** The catalog's book with the key, once the key is known. */
export function useBook(openLibraryKey: string | undefined): BookState {
  const query = useQuery<BookDetails, BookFailure>({
    queryKey: ['book', openLibraryKey],
    queryFn:
      openLibraryKey === undefined
        ? skipToken
        : () => unwrapOrThrow(withFreshAccessToken(() => fetchBook(openLibraryKey))),
  });

  if (query.data) return { status: 'loaded', book: query.data };
  if (query.error) return failedBookState(query.error);
  return { status: 'loading' };
}

function failedBookState(error: BookFailure): BookState {
  if ('type' in error) return { status: 'failed', message: callErrorMessage(error) };

  switch (error.code) {
    case 'BOOK_NOT_FOUND':
      return { status: 'not-found' };
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return { status: 'failed', message: SESSION_ENDED };
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return { status: 'failed', message: SOMETHING_WENT_WRONG };
    default:
      return { status: 'failed', message: unknownErrorMessage(error) };
  }
}

export type BookState =
  | { status: 'loading' }
  | { status: 'loaded'; book: BookDetails }
  | { status: 'not-found' }
  | { status: 'failed'; message: string };

type BookFailure = GetBookError | RefreshError | CallError;
