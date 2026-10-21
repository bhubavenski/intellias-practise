import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import type { ChangeEvent, FormEvent } from 'react';
import type { Book, BookArea, FeedPeriod } from '~/api/generated';
import { PillSelect } from '~/components/ui/pill-select';
import { BookAreaSelect } from '~/features/post-filters/book-area-select';
import { ChosenTagsAndBook } from '~/features/post-filters/chosen-tags-and-book';
import { hasChosenTagsOrBook } from '~/features/post-filters/post-match-address';
import { TagAndBookPickers } from '~/features/post-filters/tag-and-book-pickers';
import { DEFAULT_PERIODS, FEED_PERIODS, type FeedAddress } from './feed-address';

type FeedFiltersProps = {
  address: FeedAddress;
  bookTitle: string | undefined;
  onSearch: (query: string) => void;
  onAddTag: (name: string) => void;
  onRemoveTag: (name: string) => void;
  onChooseBook: (book: Book) => void;
  onRemoveBook: () => void;
  onChooseArea: (area: BookArea | undefined) => void;
  onChoosePeriod: (period: FeedPeriod | undefined) => void;
};

/**
 * The search over the posts' text, then a row of pills: the period, the area of the posts' books,
 * and a search for a tag and for a book to add. The chosen tags and book show under them.
 */
export function FeedFilters({
  address,
  bookTitle,
  onSearch,
  onAddTag,
  onRemoveTag,
  onChooseBook,
  onRemoveBook,
  onChooseArea,
  onChoosePeriod,
}: FeedFiltersProps) {
  const period = address.period ?? DEFAULT_PERIODS[address.tab];
  const periodOptions = Object.entries(FEED_PERIODS).map(([value, label]) => ({ value, label }));
  const hasChosenItems = hasChosenTagsOrBook(address);

  return (
    <div>
      <form role="search" onSubmit={submitSearch} className="relative">
        <MagnifyingGlassIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-neutral-500"
        />
        <input
          key={address.query}
          type="search"
          name="query"
          aria-label="Search posts"
          placeholder="Search posts"
          defaultValue={address.query}
          className="h-11 w-full rounded-full bg-neutral-100 pr-4 pl-12 text-neutral-900 outline-none placeholder:text-neutral-500 focus:ring-2 focus:ring-neutral-900"
        />
      </form>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <PillSelect label="Period" value={period} onChange={choosePeriod}>
          {periodOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </PillSelect>
        <BookAreaSelect area={address.area} onChange={onChooseArea} />
        <TagAndBookPickers onAddTag={onAddTag} onChooseBook={onChooseBook} />
      </div>
      {hasChosenItems && (
        <div className="mt-3">
          <ChosenTagsAndBook
            tagNames={address.tagNames}
            bookKey={address.bookKey}
            bookTitle={bookTitle}
            onRemoveTag={onRemoveTag}
            onRemoveBook={onRemoveBook}
          />
        </div>
      )}
    </div>
  );

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('query');
    onSearch(typeof query === 'string' ? query : '');
  }

  function choosePeriod(event: ChangeEvent<HTMLSelectElement>) {
    const chosen = event.target.value as FeedPeriod;
    // The tab's own default needs no place in the address.
    onChoosePeriod(chosen === DEFAULT_PERIODS[address.tab] ? undefined : chosen);
  }
}
