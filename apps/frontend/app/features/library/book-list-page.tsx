import { BookOpenIcon } from '@heroicons/react/24/outline';
import { EmptyState } from '~/components/ui/empty-state';
import { ErrorAlert } from '~/components/ui/error-alert';
import { Spinner } from '~/components/ui/spinner';
import { BookFilters } from './book-filters';
import { BookPages } from './book-pages';
import { BookTile } from './book-tile';
import { LibraryBackdrop } from './library-backdrop';
import type { useBookList } from './library.hook';
import { LibrarySearch } from './library-search';
import { LibrarySectionHeader } from './library-section-header';

type BookListPageProps = { list: ReturnType<typeof useBookList> };

/**
 * The catalog's books that match the search and the filters under it, a page at a time, in the
 * library's design.
 */
export function BookListPage({ list }: BookListPageProps) {
  const { address, books, tagCounts, pageCount } = list;
  const total = books.status === 'loaded' ? books.data.total : undefined;
  const heading = total === undefined ? 'Books' : formatBookCount(total);
  const searchKey = `${address.query}/${address.area ?? ''}`;

  return (
    <div className="font-library text-library-ink">
      <LibraryBackdrop>
        <h1 className="font-library-title text-5xl font-bold sm:text-6xl">Books</h1>
        <div className="mt-10 mb-6 lg:mt-16">
          <LibrarySearch
            key={searchKey}
            initialQuery={address.query}
            initialArea={address.area}
            onSearch={list.search}
          />
        </div>
        <div className="mb-10">
          <BookFilters
            address={address}
            tagCounts={tagCounts}
            onChooseFilter={list.chooseFilter}
            onAddTag={list.addTag}
            onRemoveTag={list.removeTag}
            onChooseSort={list.chooseSort}
          />
        </div>
        {/* The backdrop ends this far above its content's end, so this keeps it under the filters. */}
        <div className="h-52" />
      </LibraryBackdrop>
      <section
        aria-labelledby="book-list-heading"
        className="mx-auto -mt-40 max-w-7xl px-4 pb-20 sm:px-8 lg:pb-28"
      >
        <LibrarySectionHeader id="book-list-heading" title={heading} />
        {books.status === 'loading' && <Spinner className="mt-10">Loading the books…</Spinner>}
        {books.status === 'failed' && <ErrorAlert className="mt-10">{books.message}</ErrorAlert>}
        {books.status === 'loaded' && total === 0 && (
          <div className="mt-10">
            <EmptyState icon={<BookOpenIcon />} title="No books match">
              Try fewer filters, or another search.
            </EmptyState>
          </div>
        )}
        {books.status === 'loaded' && (
          <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-14 sm:mt-14 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-14">
            {books.data.books.map((book) => (
              <li key={book.openLibraryKey}>
                <BookTile book={book} />
              </li>
            ))}
          </ul>
        )}
        {pageCount > 1 && (
          <div className="mt-16">
            <BookPages page={address.page} pageCount={pageCount} onGoToPage={list.goToPage} />
          </div>
        )}
      </section>
    </div>
  );

  function formatBookCount(count: number) {
    return count === 1 ? '1 book' : `${count} books`;
  }
}
