import type { ResultAsync } from 'neverthrow';
import type { Book, Tag } from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { findBooks, findTags } from '~/features/catalog/catalog.data';
import { FilterCombobox } from '~/features/catalog/filter-combobox';

type TagAndBookPickersProps = {
  onAddTag: (name: string) => void;
  onChooseBook: (book: Book) => void;
};

/** The pills of a filter bar that search the catalog for a tag and for a book to add. */
export function TagAndBookPickers({ onAddTag, onChooseBook }: TagAndBookPickersProps) {
  return (
    <>
      <FilterCombobox<Tag>
        label="Add a tag"
        placeholder="Add a tag"
        search={findTags}
        keyOf={keyOfTag}
        renderOption={nameOfTag}
        onChoose={addTag}
      />
      <FilterCombobox<Book>
        label="Add a book"
        placeholder="Add a book"
        search={searchBooks}
        keyOf={keyOfBook}
        renderOption={renderBookOption}
        onChoose={onChooseBook}
      />
    </>
  );

  function addTag(tag: Tag) {
    onAddTag(tag.name);
  }

  function renderBookOption(book: Book) {
    return (
      <>
        <span className="block truncate font-medium">{book.title}</span>
        <span className="block truncate text-neutral-500">{book.authorNames.join(', ')}</span>
      </>
    );
  }
}

function searchBooks(query: string): ResultAsync<Book[], unknown> {
  return withFreshAccessToken(() => findBooks(query));
}

function keyOfTag(tag: Tag) {
  return String(tag.id);
}

function nameOfTag(tag: Tag) {
  return tag.name;
}

function keyOfBook(book: Book) {
  return book.openLibraryKey;
}
