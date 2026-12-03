import { XMarkIcon } from '@heroicons/react/24/outline';
import type { ChangeEvent } from 'react';
import type { Tag } from '~/api/generated';
import {
  FILTER_NAMES,
  FILTERS,
  SORTS,
  type BookListAddress,
  type FilterName,
  type Sort,
} from './book-list-address';
import { FilterSelect } from './filter-select';

/**
 * The list's filters, in a bar like the search's above them: the order, the tags, and a select for
 * each filter of FILTERS. The chosen tags show below it, each with a button that removes it.
 */
export function BookFilters({
  address,
  tagCounts,
  onChooseFilter,
  onAddTag,
  onRemoveTag,
  onChooseSort,
}: BookFiltersProps) {
  const chosenTags = tagCounts.filter(({ tag }) => address.tagIds.includes(tag.id));
  const tagsToAdd = tagCounts.filter(({ tag }) => !address.tagIds.includes(tag.id));
  const sortOptions = Object.entries(SORTS).map(([sort, label]) => ({ sort, label }));
  const filterSelects = FILTER_NAMES.map((name) => ({
    name,
    label: FILTERS[name].label,
    anyLabel: FILTERS[name].anyLabel,
    value: address.filters[name] ?? '',
    options: Object.entries(FILTERS[name].choices).map(([choice, { label }]) => ({
      choice,
      label,
    })),
  }));
  const hasChosenTags = chosenTags.length > 0;
  const defaultOrderLabel = address.query === '' ? 'Best rated' : 'Best match';

  return (
    <div>
      <div className="grid gap-1 rounded-2xl bg-white p-3 shadow-soft sm:grid-cols-2 sm:gap-y-3 sm:py-4 lg:grid-cols-4 xl:grid-cols-[repeat(7,minmax(0,auto))]">
        <FilterSelect label="Order" value={address.sort ?? ''} onChange={chooseSort}>
          <option value="">{defaultOrderLabel}</option>
          {sortOptions.map((option) => (
            <option key={option.sort} value={option.sort}>
              {option.label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Tag" value="" onChange={addTag}>
          <option value="">Add a tag</option>
          {tagsToAdd.map(({ tag, bookCount }) => (
            <option key={tag.id} value={tag.id}>
              {tag.name} ({bookCount})
            </option>
          ))}
        </FilterSelect>
        {filterSelects.map((select) => (
          <FilterSelect
            key={select.name}
            label={select.label}
            value={select.value}
            onChange={(event) => chooseFilter(select.name, event)}
          >
            <option value="">{select.anyLabel}</option>
            {select.options.map((option) => (
              <option key={option.choice} value={option.choice}>
                {option.label}
              </option>
            ))}
          </FilterSelect>
        ))}
      </div>
      {hasChosenTags && (
        <ul aria-label="Chosen tags" className="mt-4 flex flex-wrap gap-2">
          {chosenTags.map(({ tag }) => (
            <li key={tag.id}>
              <button
                type="button"
                aria-label={`Remove the tag ${tag.name}`}
                onClick={() => onRemoveTag(tag.id)}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-library-accent px-4 font-semibold text-white transition hover:brightness-110"
              >
                {tag.name}
                <XMarkIcon aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  function chooseSort(event: ChangeEvent<HTMLSelectElement>) {
    const sort = event.target.value;
    onChooseSort(sort === '' ? undefined : (sort as Sort));
  }

  function addTag(event: ChangeEvent<HTMLSelectElement>) {
    const tagId = Number(event.target.value);
    if (tagId > 0) onAddTag(tagId);
  }

  function chooseFilter(name: FilterName, event: ChangeEvent<HTMLSelectElement>) {
    const choice = event.target.value;
    onChooseFilter(name, choice === '' ? undefined : choice);
  }
}

type TagCount = { tag: Tag; bookCount: number };

type BookFiltersProps = {
  address: BookListAddress;
  tagCounts: TagCount[];
  onChooseFilter: (name: FilterName, choice: string | undefined) => void;
  onAddTag: (tagId: number) => void;
  onRemoveTag: (tagId: number) => void;
  onChooseSort: (sort: Sort | undefined) => void;
};
