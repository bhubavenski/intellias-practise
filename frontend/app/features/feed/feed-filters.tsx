import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import type { ResultAsync } from 'neverthrow';
import type { ChangeEvent, FormEvent } from 'react';
import type { Book, BookArea, FeedPeriod, Tag } from '~/api/generated';
import { ChosenFilter } from '~/components/ui/chosen-filter';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { BOOK_AREA_NAMES } from '~/features/book/book-area-names';
import { findBooks, findTags } from '~/features/catalog/catalog.data';
import { FilterCombobox } from '~/features/catalog/filter-combobox';
import { DEFAULT_PERIODS, FEED_PERIODS, type FeedAddress } from './feed-address';
import { PillSelect } from './pill-select';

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
  const areaOptions = Object.entries(BOOK_AREA_NAMES).map(([value, label]) => ({ value, label }));
  const chosenBookLabel = bookTitle ?? 'A book';
  const hasChosenItems = address.tagNames.length > 0 || address.bookKey !== undefined;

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
        <PillSelect label="Area" value={address.area ?? ''} onChange={chooseArea}>
          <option value="">Any area</option>
          {areaOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </PillSelect>
        <FilterCombobox<Tag>
          label="Add a tag"
          placeholder="Add a tag"
          search={searchTags}
          keyOf={keyOfTag}
          renderOption={nameOfTag}
          onChoose={addTag}
        />
        <FilterCombobox<Book>
          label="Add a book"
          placeholder="Add a book"
          search={searchBooks}
          keyOf={keyOfBook}
          renderOption={renderBookOption}
          onChoose={onChooseBook}
        />
      </div>
      {hasChosenItems && (
        <ul aria-label="Chosen filters" className="mt-3 flex flex-wrap gap-2">
          {address.tagNames.map((name) => (
            <li key={name}>
              <ChosenFilter
                label={name}
                removeLabel={`Remove the tag ${name}`}
                onRemove={() => onRemoveTag(name)}
              />
            </li>
          ))}
          {address.bookKey && (
            <li>
              <ChosenFilter
                label={chosenBookLabel}
                removeLabel={`Remove the book ${chosenBookLabel}`}
                onRemove={onRemoveBook}
              />
            </li>
          )}
        </ul>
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

  function chooseArea(event: ChangeEvent<HTMLSelectElement>) {
    const chosen = event.target.value;
    onChooseArea(chosen === '' ? undefined : (chosen as BookArea));
  }

  function addTag(tag: Tag) {
    onAddTag(tag.name);
  }

  function renderBookOption(book: Book) {
    return (
      <>
        <span className="block truncate font-medium">{book.title}</span>
        <span className="block truncate text-neutral-500">{book.authorNames.join(', ')}</span>
      </>
    );
  }
}

function searchTags(query: string): ResultAsync<Tag[], unknown> {
  return withFreshAccessToken(() => findTags(query));
}

function searchBooks(query: string): ResultAsync<Book[], unknown> {
  return withFreshAccessToken(() => findBooks(query));
}

function keyOfTag(tag: Tag) {
  return String(tag.id);
}

function nameOfTag(tag: Tag) {
  return tag.name;
}

function keyOfBook(book: Book) {
  return book.openLibraryKey;
}
