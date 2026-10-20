import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import type { ResultAsync } from 'neverthrow';
import type { FormEvent } from 'react';
import type { Author, Tag } from '~/api/generated';
import { ChosenFilter } from '~/components/ui/chosen-filter';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { findAuthors, findTags } from '~/features/catalog/catalog.data';
import { FilterCombobox } from '~/features/catalog/filter-combobox';
import type { ReaderListAddress } from './reader-list-address';

type ReaderFiltersProps = {
  address: ReaderListAddress;
  authorNames: Map<string, string>;
  onSearch: (query: string) => void;
  onAddTag: (tag: Tag) => void;
  onRemoveTag: (name: string) => void;
  onAddAuthor: (author: Author) => void;
  onRemoveAuthor: (key: string) => void;
};

/**
 * The search over the readers' names, then a search for an interest and for an author to add. The
 * chosen interests and authors show under them.
 */
export function ReaderFilters({
  address,
  authorNames,
  onSearch,
  onAddTag,
  onRemoveTag,
  onAddAuthor,
  onRemoveAuthor,
}: ReaderFiltersProps) {
  const chosenAuthors = address.authorKeys.map((key) => ({
    key,
    name: authorNames.get(key) ?? 'An author',
  }));
  const hasChosenItems = address.tagNames.length > 0 || chosenAuthors.length > 0;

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
          aria-label="Search readers by name"
          placeholder="Search readers by name"
          defaultValue={address.query}
          className="h-11 w-full rounded-full bg-neutral-100 pr-4 pl-12 text-neutral-900 outline-none placeholder:text-neutral-500 focus:ring-2 focus:ring-neutral-900"
        />
      </form>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FilterCombobox<Tag>
          label="Add an interest"
          placeholder="Add an interest"
          search={searchTags}
          keyOf={keyOfTag}
          renderOption={nameOfTag}
          onChoose={onAddTag}
        />
        <FilterCombobox<Author>
          label="Add an author"
          placeholder="Add an author"
          search={searchAuthors}
          keyOf={keyOfAuthor}
          renderOption={renderAuthorOption}
          onChoose={onAddAuthor}
        />
      </div>
      {hasChosenItems && (
        <ul aria-label="Chosen filters" className="mt-3 flex flex-wrap gap-2">
          {address.tagNames.map((name) => (
            <li key={name}>
              <ChosenFilter
                label={name}
                removeLabel={`Remove the interest ${name}`}
                onRemove={() => onRemoveTag(name)}
              />
            </li>
          ))}
          {chosenAuthors.map((author) => (
            <li key={author.key}>
              <ChosenFilter
                label={author.name}
                removeLabel={`Remove the author ${author.name}`}
                onRemove={() => onRemoveAuthor(author.key)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('query');
    onSearch(typeof query === 'string' ? query : '');
  }

  function renderAuthorOption(author: Author) {
    return (
      <>
        <span className="block truncate font-medium">{author.name}</span>
        {author.topWork && (
          <span className="block truncate text-neutral-500">{author.topWork}</span>
        )}
      </>
    );
  }
}

function searchTags(query: string): ResultAsync<Tag[], unknown> {
  return withFreshAccessToken(() => findTags(query));
}

function searchAuthors(query: string): ResultAsync<Author[], unknown> {
  return withFreshAccessToken(() => findAuthors(query));
}

function keyOfTag(tag: Tag) {
  return String(tag.id);
}

function nameOfTag(tag: Tag) {
  return tag.name;
}

function keyOfAuthor(author: Author) {
  return author.openLibraryKey;
}
