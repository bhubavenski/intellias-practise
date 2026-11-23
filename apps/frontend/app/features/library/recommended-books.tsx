import { ChevronRightIcon } from '@heroicons/react/24/outline';
import { Link } from 'react-router';
import type { BookListItem } from '~/api/generated';
import { ErrorAlert } from '~/components/ui/error-alert';
import { Spinner } from '~/components/ui/spinner';
import { BookCover } from '~/features/book/book-cover';
import { bookListPath } from './book-list-address';
import type { Loaded } from './library.hook';
import { LibrarySectionHeader } from './library-section-header';

/** On a narrow screen the covers scroll sideways. "View all" lists the best rated books. */
export function RecommendedBooks({ books }: RecommendedBooksProps) {
  const allBooksPath = bookListPath({ sort: 'rating' });

  return (
    <section aria-labelledby="recommended-books-heading">
      <LibrarySectionHeader
        id="recommended-books-heading"
        title="Recommended books"
        action={
          <Link
            to={allBooksPath}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-white px-4 font-semibold shadow-soft transition hover:bg-neutral-50 sm:h-14 sm:px-6 sm:text-lg"
          >
            View all
            <ChevronRightIcon aria-hidden className="size-5" />
          </Link>
        }
      />
      {books.status === 'loading' && <Spinner className="mt-10 pb-16">Loading your books…</Spinner>}
      {books.status === 'failed' && <ErrorAlert className="mt-10 mb-16">{books.message}</ErrorAlert>}
      {books.status === 'loaded' && (
        <ul className="-mx-4 mt-10 flex snap-x gap-6 overflow-x-auto px-4 pt-2 pb-16 sm:mt-14 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-14 lg:overflow-visible lg:px-0">
          {books.data.map((book) => (
            <li key={book.openLibraryKey} className="w-52 shrink-0 snap-start sm:w-60 lg:w-auto">
              <Link to={bookPathOf(book)} className="block transition hover:-translate-y-1">
                <BookCover title={book.title} coverUrl={book.coverUrl} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  function bookPathOf(book: BookListItem) {
    return `/books/${book.openLibraryKey}`;
  }
}

type RecommendedBooksProps = { books: Loaded<BookListItem[]> };
