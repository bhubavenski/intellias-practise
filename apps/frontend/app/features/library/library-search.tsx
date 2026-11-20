import { ChevronDownIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { BookArea } from '~/api/generated';
import { BOOK_AREA_NAMES } from '~/features/book/book-area-names';

const AREA_OPTIONS = Object.entries(BOOK_AREA_NAMES).map(([area, name]) => ({ area, name }));

type LibrarySearchProps = {
  initialQuery: string;
  initialArea: BookArea | undefined;
  onSearch: (query: string, area: BookArea | undefined) => void;
};

/** The search of the whole catalog: an area, or all, and part of a title or an author. */
export function LibrarySearch({ initialQuery, initialArea, onSearch }: LibrarySearchProps) {
  const [query, setQuery] = useState(initialQuery);
  const [area, setArea] = useState(initialArea ?? '');

  return (
    <form
      role="search"
      onSubmit={search}
      className="flex flex-col gap-3 rounded-2xl bg-white p-3 shadow-soft sm:flex-row sm:items-center sm:gap-0 sm:py-3 sm:pr-3 sm:pl-6"
    >
      <div className="relative sm:border-r sm:border-library-line sm:pr-8">
        <select
          aria-label="Area"
          value={area}
          onChange={changeArea}
          className="w-full cursor-pointer appearance-none bg-transparent py-2 pr-8 pl-3 text-lg text-library-muted outline-none sm:pl-0"
        >
          <option value="">All areas</option>
          {AREA_OPTIONS.map((option) => (
            <option key={option.area} value={option.area}>
              {option.name}
            </option>
          ))}
        </select>
        <ChevronDownIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-2 size-5 -translate-y-1/2 text-library-muted sm:right-8"
        />
      </div>
      <label className="flex flex-1 items-center gap-4 px-3 sm:px-8">
        <MagnifyingGlassIcon aria-hidden className="size-6 shrink-0 text-library-muted" />
        <input
          type="search"
          aria-label="Title or author"
          placeholder="Find the book you like…"
          value={query}
          onChange={changeQuery}
          className="w-full bg-transparent py-2 text-lg outline-none placeholder:text-library-muted/60"
        />
      </label>
      <button
        type="submit"
        className="h-14 cursor-pointer rounded-xl bg-library-accent px-14 text-lg font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-library-accent"
      >
        Search
      </button>
    </form>
  );

  function changeArea(event: ChangeEvent<HTMLSelectElement>) {
    setArea(event.target.value);
  }

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const chosenArea = area === '' ? undefined : (area as BookArea);
    onSearch(query, chosenArea);
  }
}
