import {
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Description,
  Field,
  Label,
} from '@headlessui/react';
import { CheckIcon } from '@heroicons/react/24/outline';
import type { ChangeEvent, KeyboardEvent, ReactNode } from 'react';
import { Chip } from './chip';
import { fieldStyles } from './field-styles';

/**
 * The selected items as chips, then an input that searches for more. Choosing a selected option
 * again removes it, and so does Backspace in the empty input for the last chip.
 */
export function ChipCombobox<T>({
  label,
  hint,
  error,
  placeholder,
  maxLength,
  selected,
  onChange,
  query,
  onQueryChange,
  options,
  keyOf,
  labelOf,
  renderOption = labelOf,
}: ChipComboboxProps<T>) {
  const styles = fieldStyles(error);
  const boxClassName = `flex min-h-12 flex-wrap items-center gap-2 px-3 py-2 ${styles.box}`;
  const message = error ?? hint;
  const isInvalid = error ? true : undefined;
  const chips = selected.map((item) => ({ item, key: keyOf(item), label: labelOf(item) }));
  const listedOptions = options.map((option) => ({
    option,
    key: keyOf(option),
    content: renderOption(option),
  }));
  const hasOptions = listedOptions.length > 0;

  return (
    <Field className="flex flex-col gap-2">
      <Label className={styles.label}>{label}</Label>
      <Combobox multiple value={selected} by={isSameItem} onChange={select} onClose={clearQuery}>
        <div className="relative">
          <div className={boxClassName}>
            {chips.map((chip) => (
              <Chip key={chip.key} label={chip.label} onRemove={() => remove(chip.item)} />
            ))}
            <ComboboxInput
              value={query}
              onChange={changeQuery}
              onKeyDown={removeLastChipOnBackspace}
              placeholder={placeholder}
              maxLength={maxLength}
              aria-invalid={isInvalid}
              className="h-8 min-w-32 flex-1 bg-transparent px-1 text-sm text-ink-950 outline-none placeholder:text-ink-400"
            />
          </div>
          {hasOptions && (
            <ComboboxOptions className="absolute top-full z-10 mt-2 max-h-64 w-full overflow-auto rounded-xl border border-line bg-white p-1 shadow-card">
              {listedOptions.map(({ option, key, content }) => (
                <ComboboxOption
                  key={key}
                  value={option}
                  className="group flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-700 data-focus:bg-canvas data-focus:text-ink-950"
                >
                  <CheckIcon className="invisible size-4 shrink-0 group-data-selected:visible" />
                  <span className="min-w-0">{content}</span>
                </ComboboxOption>
              ))}
            </ComboboxOptions>
          )}
        </div>
      </Combobox>
      {message && <Description className={styles.message}>{message}</Description>}
    </Field>
  );

  function select(items: T[]) {
    onChange(items);
    onQueryChange('');
  }

  function remove(item: T) {
    onChange(selected.filter((chosen) => !isSameItem(chosen, item)));
  }

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    onQueryChange(event.target.value);
  }

  function clearQuery() {
    onQueryChange('');
  }

  function removeLastChipOnBackspace(event: KeyboardEvent<HTMLInputElement>) {
    const isBackspaceInEmptyInput = event.key === 'Backspace' && query === '';
    if (isBackspaceInEmptyInput) onChange(selected.slice(0, -1));
  }

  function isSameItem(a: T, b: T) {
    return keyOf(a) === keyOf(b);
  }
}

type ChipComboboxProps<T> = {
  label: string;
  /** Shown under the field until there's an error. */
  hint?: string;
  error?: string;
  placeholder?: string;
  maxLength?: number;
  selected: T[];
  onChange: (selected: T[]) => void;
  query: string;
  onQueryChange: (query: string) => void;
  /** The options for the query, in the list's order. */
  options: T[];
  /** Items with the same key are one item. */
  keyOf: (item: T) => string;
  labelOf: (item: T) => string;
  /** An option's content in the list; its label by default. */
  renderOption?: (item: T) => ReactNode;
};
