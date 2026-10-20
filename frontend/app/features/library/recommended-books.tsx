import { ChevronRightIcon } from '@heroicons/react/24/outline';
import { Link } from 'react-router';
import type { Book } from '~/api/generated';
import { BookCover } from '~/features/book/book-cover';
import { LibrarySectionHeader } from './library-section-header';

type RecommendedBooksProps = { books: Book[] };

/** On a narrow screen the covers scroll sideways. */
export function RecommendedBooks({ books }: RecommendedBooksProps) {
  return (
    <section aria-labelledby="recommended-books-heading">
      <LibrarySectionHeader
        id="recommended-books-heading"
        title="Recommended books"
        action={
          <button
            type="button"
            className="inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-white px-4 font-semibold sm:h-14 sm:px-6 sm:text-lg shadow-soft transition hover:bg-neutral-50"
          >
            View all
            <ChevronRightIcon aria-hidden className="size-5" />
          </button>
        }
      />
      <ul className="-mx-4 mt-10 flex snap-x gap-6 overflow-x-auto px-4 pt-2 pb-16 sm:mt-14 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-14 lg:overflow-visible lg:px-0">
        {books.map((book) => (
          <li key={book.openLibraryKey} className="w-52 shrink-0 snap-start sm:w-60 lg:w-auto">
            <Link to={bookPathOf(book)} className="block transition hover:-translate-y-1">
              <BookCover title={book.title} coverUrl={book.coverUrl} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

  function bookPathOf(book: Book) {
    return `/books/${book.openLibraryKey}`;
  }
}
