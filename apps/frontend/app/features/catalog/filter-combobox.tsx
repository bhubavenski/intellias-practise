import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import { PlusIcon } from '@heroicons/react/24/outline';
import type { ResultAsync } from 'neverthrow';
import { useState, type ChangeEvent, type ReactNode } from 'react';
import { FILTER_PILL_STYLES } from '~/components/ui/filter-pill-styles';
import { Spinner } from '~/components/ui/spinner';
import { useSearchResults } from './search-results.hook';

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
        <PlusIcon aria-hidden className={FILTER_PILL_STYLES.icon} />
        <ComboboxInput
          aria-label={label}
          value={query}
          onChange={changeQuery}
          placeholder={placeholder}
          className={FILTER_PILL_STYLES.input}
        />
        {showsOptions && (
          <ComboboxOptions static className={FILTER_PILL_STYLES.options}>
            {options.map((option) => (
              <ComboboxOption
                key={option.key}
                value={option.item}
                className={FILTER_PILL_STYLES.option}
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

type FilterComboboxProps<T> = {
  label: string;
  placeholder: string;
  search: (query: string) => ResultAsync<T[], unknown>;
  keyOf: (item: T) => string;
  renderOption: (item: T) => ReactNode;
  onChoose: (item: T) => void;
};
