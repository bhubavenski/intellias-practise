import { useState } from 'react';
import { ChipCombobox } from '~/components/ui/chip-combobox';
import { useSearchResults } from '~/features/catalog/search-results.hook';
import {
  cleanTagName,
  includesTagName,
  normalizeTagName,
  searchTagNames,
  TAG_NAME_MAX_LENGTH,
} from '~/features/catalog/tag-names';

export const MAX_INTERESTS = 20;

export function InterestsField({ names, onChange, error }: InterestsFieldProps) {
  const [query, setQuery] = useState('');
  const { results: foundNames } = useSearchResults(searchTagNames, query);
  const typedName = cleanTagName(query);
  const isTypedNameNew =
    typedName !== '' && !includesTagName(foundNames, typedName) && !includesTagName(names, typedName);
  const options = isTypedNameNew ? [...foundNames, typedName] : foundNames;

  return (
    <ChipCombobox
      label="Topics"
      hint={`Up to ${MAX_INTERESTS} topics. Choose one from the list, or add your own.`}
      error={error}
      placeholder="Software architecture, law…"
      maxLength={TAG_NAME_MAX_LENGTH}
      selected={names}
      onChange={onChange}
      query={query}
      onQueryChange={setQuery}
      options={options}
      keyOf={normalizeTagName}
      labelOf={String}
      renderOption={optionContent}
    />
  );

  function optionContent(name: string) {
    return isTypedNameNew && name === typedName ? `Add “${name}”` : name;
  }
}

type InterestsFieldProps = {
  names: string[];
  onChange: (names: string[]) => void;
  error?: string;
};
