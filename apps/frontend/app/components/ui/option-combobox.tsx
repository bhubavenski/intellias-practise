import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import { PlusIcon } from '@heroicons/react/24/outline';
import { useState, type ChangeEvent, type MouseEvent, type ReactNode } from 'react';
import { FILTER_PILL_STYLES } from './filter-pill-styles';

/**
 * A pill of the filter bar that opens its options when it's focused, keeps the ones that have
 * what's typed, and adds the choice.
 */
export function OptionCombobox<T>({
  label,
  placeholder,
  options,
  keyOf,
  textOf,
  renderOption,
  noOptionsText,
  onChoose,
}: OptionComboboxProps<T>) {
  const [query, setQuery] = useState('');
  const shownOptions = optionsWithQuery();
  const hasNoOptions = shownOptions.length === 0;

  return (
    <Combobox<T | null> value={null} onChange={choose} onClose={clearQuery} immediate>
      <div className="relative">
        <PlusIcon aria-hidden className={FILTER_PILL_STYLES.icon} />
        <ComboboxInput
          aria-label={label}
          value={query}
          onChange={changeQuery}
          onClick={reopenOptions}
          placeholder={placeholder}
          className={FILTER_PILL_STYLES.input}
        />
        <ComboboxOptions className={FILTER_PILL_STYLES.options}>
          {shownOptions.map((option) => (
            <ComboboxOption
              key={keyOf(option)}
              value={option}
              className={FILTER_PILL_STYLES.option}
            >
              {renderOption(option)}
            </ComboboxOption>
          ))}
          {hasNoOptions && <p className="px-3 py-2 text-sm text-neutral-500">{noOptionsText}</p>}
        </ComboboxOptions>
      </div>
    </Combobox>
  );

  function optionsWithQuery() {
    const typed = query.trim().toLowerCase();
    return options.filter((option) => textOf(option).toLowerCase().includes(typed));
  }

  function choose(option: T | null) {
    if (option !== null) onChoose(option);
    setQuery('');
  }

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
  }

  /**
   * `immediate` opens the options when the input gets the focus, which it keeps after a choice, so
   * a click on it focuses it again.
   */
  function reopenOptions(event: MouseEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    if (input.hasAttribute('data-open')) return;

    input.blur();
    input.focus();
  }

  function clearQuery() {
    setQuery('');
  }
}

type OptionComboboxProps<T> = {
  label: string;
  placeholder: string;
  options: T[];
  keyOf: (option: T) => string;
  /** The text that what's typed is looked for in. */
  textOf: (option: T) => string;
  renderOption: (option: T) => ReactNode;
  /** Shows in the open list when no option has what's typed. */
  noOptionsText: string;
  onChoose: (option: T) => void;
};
