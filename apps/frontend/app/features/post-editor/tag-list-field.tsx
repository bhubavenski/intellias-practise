import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import { PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useId, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent } from 'react';
import { Spinner } from '~/components/ui/spinner';
import { useSearchResults } from '~/features/catalog/search-results.hook';
import {
  cleanTagName,
  includesTagName,
  normalizeTagName,
  searchTagNames,
  TAG_NAME_MAX_LENGTH,
} from '~/features/catalog/tag-names';

export const MAX_TAGS = 5;

const TAG_BOX = 'flex h-8 items-center bg-editor-tag px-3 text-sm text-editor-tag-ink';

/**
 * The post's tags, then a "+" that opens an empty tag to type in. What's typed finds existing tags;
 * Enter adds the chosen one, or what's typed. Escape, or leaving the tag, closes it without adding.
 */
export function TagListField({ tags, onChange }: TagListFieldProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [query, setQuery] = useState('');
  const { results: foundNames, isSearching } = useSearchResults(searchTagNames, query);
  const labelId = useId();
  const typedName = cleanTagName(query);
  const isTypedNameNew = typedName !== '' && !includesTagName(foundNames, typedName);
  const suggestions = foundNames.filter((name) => !includesTagName(tags, name));
  const options = isTypedNameNew ? [typedName, ...suggestions] : suggestions;
  const showsOptions = isAdding && (options.length > 0 || isSearching);
  const canAddMore = tags.length < MAX_TAGS;
  const showsAddButton = canAddMore && !isAdding;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id={labelId} className="mr-1 text-sm text-editor-muted">
        Tags:
      </span>
      <ul aria-labelledby={labelId} className="contents">
        {tags.map((tag) => (
          <li key={normalizeTagName(tag)} className={`group gap-1.5 ${TAG_BOX}`}>
            {tag}
            <button
              type="button"
              aria-label={`Remove ${tag}`}
              onClick={() => removeTag(tag)}
              className="-mr-1 grid size-5 cursor-pointer place-items-center opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
            >
              <XMarkIcon className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      {isAdding && (
        <Combobox<string | null> value={null} onChange={addTag} onClose={clearQuery}>
          <div className="relative">
            <ComboboxInput
              aria-label="New tag"
              autoFocus
              value={query}
              maxLength={TAG_NAME_MAX_LENGTH}
              onChange={changeQuery}
              onKeyDown={stopAddingOnEscape}
              onBlur={stopAddingOnLeave}
              placeholder="Tag"
              className={`w-40 outline-none placeholder:text-editor-tag-ink/50 ${TAG_BOX}`}
            />
            {showsOptions && (
              <ComboboxOptions
                static
                className="absolute bottom-full left-0 z-10 mb-2 max-h-64 w-64 overflow-auto rounded-xl border border-line bg-white p-1 font-sans shadow-card"
              >
                {options.map((name) => (
                  <ComboboxOption
                    key={normalizeTagName(name)}
                    value={name}
                    className="cursor-pointer rounded-lg px-3 py-2 text-sm text-ink-700 data-focus:bg-editor-active data-focus:text-editor-accent"
                  >
                    {optionLabel(name)}
                  </ComboboxOption>
                ))}
                {isSearching && (
                  <Spinner className="px-3 py-2 text-sm text-ink-400">Searching for tags…</Spinner>
                )}
              </ComboboxOptions>
            )}
          </div>
        </Combobox>
      )}
      {showsAddButton && (
        <button
          type="button"
          aria-label="Add a tag"
          onClick={startAdding}
          className="grid size-8 cursor-pointer place-items-center border border-dashed border-editor-tag-ink/40 text-editor-tag-ink transition hover:bg-editor-tag"
        >
          <PlusIcon className="size-4" />
        </button>
      )}
    </div>
  );

  function optionLabel(name: string) {
    return isTypedNameNew && name === typedName ? `Add “${name}”` : name;
  }

  function startAdding() {
    setIsAdding(true);
  }

  function stopAdding() {
    setIsAdding(false);
    setQuery('');
  }

  function addTag(name: string | null) {
    if (name === null) return;

    if (!includesTagName(tags, name)) onChange([...tags, name]);
    stopAdding();
  }

  function removeTag(tag: string) {
    onChange(tags.filter((listed) => listed !== tag));
  }

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
  }

  function clearQuery() {
    setQuery('');
  }

  function stopAddingOnEscape(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') stopAdding();
  }

  /** Choosing an option with the mouse moves the focus to it, which doesn't close the tag. */
  function stopAddingOnLeave(event: FocusEvent<HTMLInputElement>) {
    const focused = event.relatedTarget;
    const isChoosingOption = focused instanceof Element && focused.closest('[role="listbox"]');
    if (!isChoosingOption) stopAdding();
  }
}

type TagListFieldProps = {
  tags: string[];
  onChange: (tags: string[]) => void;
};
