import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import type { Book } from '~/api/generated';
import { notify } from '~/components/notify';
import { useBook } from '~/features/book/book.hook';

/**
 * Puts the book of `?book=<openLibraryKey>`, which a book's page links with, in the draft, and
 * takes it out of the address, so that a reload doesn't put it back after the author removed it.
 */
export function useBookFromAddress(changeBook: (book: Book) => void) {
  const [searchParams, setSearchParams] = useSearchParams();
  const bookKey = searchParams.get('book') ?? undefined;
  const bookState = useBook(bookKey);

  useEffect(takeBook, [bookState.status]);

  function takeBook() {
    if (bookState.status === 'loading') return;

    if (bookState.status === 'loaded') changeBook(bookState.book);
    if (bookState.status === 'not-found') notify.error("This book isn't in the catalog.");
    if (bookState.status === 'failed') notify.error(bookState.message);
    setSearchParams({}, { replace: true });
  }
}
