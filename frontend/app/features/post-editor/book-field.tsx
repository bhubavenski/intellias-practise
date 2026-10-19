import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions, Field, Label } from '@headlessui/react';
import { BookOpenIcon, XMarkIcon } from '@heroicons/react/24/outline';
import type { ResultAsync } from 'neverthrow';
import { useState, type ChangeEvent } from 'react';
import { Spinner } from '~/components/ui/spinner';
import type { Book } from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { findBooks } from '~/features/catalog/catalog.data';
import { useSearchResults } from '~/features/catalog/search-results.hook';

type BookFieldProps = {
  book: Book | null;
  onChange: (book: Book | null) => void;
  error?: string;
};

/** The book the post is about, found by its title or authors while they're typed. */
export function BookField({ book, onChange, error }: BookFieldProps) {
  const [query, setQuery] = useState('');
  const { results: foundBooks, isSearching } = useSearchResults(searchBooks, query);
  const options = foundBooks.map((found) => ({
    book: found,
    byline: bylineOf(found),
  }));
  const showsOptions = options.length > 0 || isSearching;
  const chosenByline = book ? bylineOf(book) : undefined;

  return (
    <Field className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-3">
        <Label className="text-sm text-editor-muted">In reference to:</Label>
        {book ? (
          <span className="flex items-center gap-2 text-sm text-editor-ink">
            <span>
              <span className="font-medium">{book.title}</span>
              {chosenByline && <span className="text-editor-muted"> · {chosenByline}</span>}
            </span>
            <button
              type="button"
              aria-label={`Remove ${book.title}`}
              onClick={clearBook}
              className="grid size-6 cursor-pointer place-items-center rounded-full text-editor-muted hover:bg-canvas hover:text-editor-ink"
            >
              <XMarkIcon className="size-4" />
            </button>
          </span>
        ) : (
          <Combobox<Book | null> value={null} onChange={chooseBook} onClose={clearQuery}>
            <div className="relative">
              <ComboboxInput
                value={query}
                onChange={changeQuery}
                placeholder="A book's title or author"
                className="h-9 w-64 border-b border-line bg-transparent text-sm text-editor-ink outline-none placeholder:text-editor-label focus:border-editor-accent"
              />
              {showsOptions && (
                <ComboboxOptions
                  static
                  className="absolute right-0 bottom-full z-10 mb-2 max-h-80 w-96 overflow-auto rounded-xl border border-line bg-white p-1 shadow-card"
                >
                  {options.map((option) => (
                    <ComboboxOption
                      key={option.book.openLibraryKey}
                      value={option.book}
                      className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 data-focus:bg-editor-active"
                    >
                      {option.book.coverUrl ? (
                        <img
                          src={option.book.coverUrl}
                          alt=""
                          className="h-12 w-8 shrink-0 bg-canvas object-cover"
                        />
                      ) : (
                        <span className="grid h-12 w-8 shrink-0 place-items-center bg-canvas text-ink-400">
                          <BookOpenIcon className="size-4" />
                        </span>
                      )}
                      <span className="min-w-0 text-sm">
                        <span className="block truncate font-medium text-editor-ink">
                          {option.book.title}
                        </span>
                        {option.byline && (
                          <span className="block truncate text-editor-muted">{option.byline}</span>
                        )}
                      </span>
                    </ComboboxOption>
                  ))}
                  {isSearching && (
                    <Spinner className="px-3 py-2 text-sm text-ink-400">Searching for books…</Spinner>
                  )}
                </ComboboxOptions>
              )}
            </div>
          </Combobox>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </Field>
  );

  function chooseBook(chosen: Book | null) {
    onChange(chosen);
    setQuery('');
  }

  function clearBook() {
    onChange(null);
  }

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
  }

  function clearQuery() {
    setQuery('');
  }
}

function searchBooks(query: string): ResultAsync<Book[], unknown> {
  return withFreshAccessToken(() => findBooks(query));
}

/** "Robert C. Martin, 2008", or as much of it as the book has. */
function bylineOf({ authorNames, firstPublishYear }: Book) {
  const parts = [authorNames.join(', '), firstPublishYear?.toString()].filter(Boolean);
  return parts.join(', ');
}
