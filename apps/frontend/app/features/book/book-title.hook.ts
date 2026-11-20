import { skipToken, useQuery } from '@tanstack/react-query';
import type { BookDetails } from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchBook } from './book.data';

/** The title of the book with this key, once it's loaded. */
export function useBookTitle(bookKey: string | undefined, isSignedIn: boolean): string | undefined {
  const book = useQuery<BookDetails>({
    queryKey: ['book', bookKey],
    queryFn:
      isSignedIn && bookKey !== undefined
        ? () => unwrapOrThrow(withFreshAccessToken(() => fetchBook(bookKey)))
        : skipToken,
  });

  return book.data?.title;
}
