import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import { PlusIcon } from '@heroicons/react/24/outline';
import type { ResultAsync } from 'neverthrow';
import { useState, type ChangeEvent, type ReactNode } from 'react';
import { Spinner } from '~/components/ui/spinner';
import { useSearchResults } from '~/features/catalog/search-results.hook';

type FilterComboboxProps<T> = {
  label: string;
  placeholder: string;
  search: (query: string) => ResultAsync<T[], unknown>;
  keyOf: (item: T) => string;
  renderOption: (item: T) => ReactNode;
  onChoose: (item: T) => void;
};

/** A pill of the filter bar that searches the catalog while it's typed in, and adds the choice. */
export function FilterCombobox<T>({
  label,
  placeholder,
  search,
  keyOf,
  renderOption,
  onChoose,
}: FilterComboboxProps<T>) {
  const [query, setQuery] = useState('');
  const { results, isSearching } = useSearchResults(search, query);
  const options = results.map((item) => ({ item, key: keyOf(item) }));
  const showsOptions = options.length > 0 || isSearching;

  return (
    <Combobox<T | null> value={null} onChange={choose} onClose={clearQuery}>
      <div className="relative">
        <PlusIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500"
        />
        <ComboboxInput
          aria-label={label}
          value={query}
          onChange={changeQuery}
          placeholder={placeholder}
          className="h-9 w-36 rounded-full border border-neutral-300 bg-white pr-3 pl-8 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-900"
        />
        {showsOptions && (
          <ComboboxOptions
            static
            className="absolute top-full left-0 z-20 mt-2 max-h-80 w-80 overflow-auto rounded-xl border border-neutral-200 bg-white p-1 shadow-card"
          >
            {options.map((option) => (
              <ComboboxOption
                key={option.key}
                value={option.item}
                className="cursor-pointer rounded-lg px-3 py-2 text-sm text-neutral-900 data-focus:bg-neutral-100"
              >
                {renderOption(option.item)}
              </ComboboxOption>
            ))}
            {isSearching && (
              <Spinner className="px-3 py-2 text-sm text-neutral-500">Searching…</Spinner>
            )}
          </ComboboxOptions>
        )}
      </div>
    </Combobox>
  );

  function choose(item: T | null) {
    if (item !== null) onChoose(item);
    setQuery('');
  }

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
  }

  function clearQuery() {
    setQuery('');
  }
}
