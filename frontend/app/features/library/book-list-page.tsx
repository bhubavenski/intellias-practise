import { AdjustmentsHorizontalIcon, BookOpenIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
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
 * The catalog's books that match the search and the filters, a page at a time, in the library's
 * design. The filters show under the search once the list's Filter button opens them, or at once
 * when some are chosen.
 */
export function BookListPage({ list }: BookListPageProps) {
  const { address, books, tagCounts, pageCount } = list;
  const hasChosenTags = address.tagIds.length > 0;
  const hasChosenFilters = Object.keys(address.filters).length > 0 || address.sort !== undefined;
  const [areFiltersOpen, setAreFiltersOpen] = useState(hasChosenTags || hasChosenFilters);
  const total = books.status === 'loaded' ? books.data.total : undefined;
  const heading = total === undefined ? 'Books' : formatBookCount(total);
  const searchKey = `${address.query}/${address.area ?? ''}`;

  return (
    <div className="font-library text-library-ink">
      <LibraryBackdrop>
        <h1 className="font-library-title text-5xl font-bold sm:text-6xl">Books</h1>
        <div className="mt-10 max-w-5xl lg:mt-16">
          <LibrarySearch
            key={searchKey}
            initialQuery={address.query}
            initialArea={address.area}
            onSearch={list.search}
          />
        </div>
        {areFiltersOpen && (
          <div className="mt-4 max-w-5xl">
            <BookFilters
              address={address}
              tagCounts={tagCounts}
              onChooseFilter={list.chooseFilter}
              onAddTag={list.addTag}
              onRemoveTag={list.removeTag}
              onChooseSort={list.chooseSort}
            />
          </div>
        )}
        {/* The backdrop ends this far above its content's end, so this keeps it under the filters. */}
        <div className="h-52" />
      </LibraryBackdrop>
      <section
        aria-labelledby="book-list-heading"
        className="mx-auto -mt-40 max-w-7xl px-4 pb-20 sm:px-8 lg:pb-28"
      >
        <LibrarySectionHeader
          id="book-list-heading"
          title={heading}
          action={
            <button
              type="button"
              aria-label="Filters"
              aria-expanded={areFiltersOpen}
              onClick={toggleFilters}
              className={filterButtonClassName()}
            >
              <AdjustmentsHorizontalIcon aria-hidden className="size-7" />
            </button>
          }
        />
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

  function toggleFilters() {
    setAreFiltersOpen((isOpen) => !isOpen);
  }

  function filterButtonClassName() {
    const colors = areFiltersOpen
      ? 'bg-library-accent text-white border-library-accent'
      : 'border-library-ink hover:bg-library-tile';
    const shape = 'grid size-12 shrink-0 place-items-center rounded-2xl border-2 sm:size-16';
    return `${shape} cursor-pointer transition ${colors}`;
  }

  function formatBookCount(count: number) {
    return count === 1 ? '1 book' : `${count} books`;
  }
}
