import type { ResultAsync } from 'neverthrow';
import { useState } from 'react';
import { ChipCombobox } from '~/components/ui/chip-combobox';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { findTags } from '~/features/catalog/catalog.data';
import { useSearchResults } from '~/features/catalog/search-results.hook';

type InterestsFieldProps = {
  names: string[];
  onChange: (names: string[]) => void;
  error?: string;
};

const NAME_MAX_LENGTH = 50;

export function InterestsField({ names, onChange, error }: InterestsFieldProps) {
  const [query, setQuery] = useState('');
  const foundNames = useSearchResults(searchTagNames, query);
  const typedName = cleanName(query);
  const isTypedNameNew =
    typedName !== '' && !includesName(foundNames, typedName) && !includesName(names, typedName);
  const options = isTypedNameNew ? [...foundNames, typedName] : foundNames;

  return (
    <ChipCombobox
      label="Topics"
      hint="Up to 20 topics. Choose one from the list, or add your own."
      error={error}
      placeholder="Software architecture, law…"
      maxLength={NAME_MAX_LENGTH}
      selected={names}
      onChange={onChange}
      query={query}
      onQueryChange={setQuery}
      options={options}
      keyOf={normalizeName}
      labelOf={String}
      renderOption={optionContent}
    />
  );

  function optionContent(name: string) {
    return isTypedNameNew && name === typedName ? `Add “${name}”` : name;
  }
}

function searchTagNames(query: string): ResultAsync<string[], unknown> {
  return withFreshAccessToken(() => findTags(query)).map((tags) => tags.map((tag) => tag.name));
}

/** A name as the API stores a tag's: trimmed, with its runs of whitespace collapsed. */
function cleanName(name: string) {
  return name.replace(/\s+/g, ' ').trim();
}

/** Names that are equal once normalized are one tag. */
function normalizeName(name: string) {
  return cleanName(name).toLowerCase();
}

function includesName(list: string[], name: string) {
  const normalized = normalizeName(name);
  return list.some((listed) => normalizeName(listed) === normalized);
}
