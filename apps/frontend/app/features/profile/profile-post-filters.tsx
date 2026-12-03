import type { ChangeEvent } from 'react';
import type { Book, BookArea, PostType, Visibility } from '~/api/generated';
import { OptionCombobox } from '~/components/ui/option-combobox';
import { PillSelect } from '~/components/ui/pill-select';
import { VISIBILITY_OPTIONS } from '~/features/post/visibility-options';
import { BookAreaSelect } from '~/features/post-filters/book-area-select';
import { ChosenTagsAndBook } from '~/features/post-filters/chosen-tags-and-book';
import { hasChosenTagsOrBook } from '~/features/post-filters/post-match-address';
import type { BookOption, TagOption } from './profile-post-options.hook';
import { POST_TYPE_NAMES, type ProfilePostsAddress } from './profile-posts-address';

/**
 * A row of pills: the type of the posts, who sees them, the area of their books, and the tags and
 * the books of the posts to add, with how many posts each would list. The chosen tags and book show
 * under them.
 */
export function ProfilePostFilters({
  address,
  bookTitle,
  tagOptions,
  bookOptions,
  showsVisibility,
  onAddTag,
  onRemoveTag,
  onChooseBook,
  onRemoveBook,
  onChooseArea,
  onChooseVisibility,
  onChooseType,
}: ProfilePostFiltersProps) {
  const typeOptions = Object.entries(POST_TYPE_NAMES).map(([value, label]) => ({ value, label }));
  const chosenType = address.type ?? '';
  const chosenVisibility = address.visibility ?? '';
  const hasChosenItems = hasChosenTagsOrBook(address);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <PillSelect label="Type" value={chosenType} onChange={chooseType}>
          <option value="">Posts and reposts</option>
          {typeOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </PillSelect>
        {showsVisibility && (
          <PillSelect label="Visibility" value={chosenVisibility} onChange={chooseVisibility}>
            <option value="">Any visibility</option>
            {VISIBILITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </PillSelect>
        )}
        <BookAreaSelect area={address.area} onChange={onChooseArea} />
        <OptionCombobox<TagOption>
          label="Add a tag"
          placeholder="Add a tag"
          options={tagOptions}
          keyOf={keyOfTagOption}
          textOf={nameOfTagOption}
          renderOption={renderTagOption}
          noOptionsText="No tags to add"
          onChoose={addTag}
        />
        <OptionCombobox<BookOption>
          label="Add a book"
          placeholder="Add a book"
          options={bookOptions}
          keyOf={keyOfBookOption}
          textOf={textOfBookOption}
          renderOption={renderBookOption}
          noOptionsText="No books to add"
          onChoose={chooseBook}
        />
      </div>
      {hasChosenItems && (
        <div className="mt-3">
          <ChosenTagsAndBook
            tagNames={address.tagNames}
            bookKey={address.bookKey}
            bookTitle={bookTitle}
            onRemoveTag={onRemoveTag}
            onRemoveBook={onRemoveBook}
          />
        </div>
      )}
    </div>
  );

  function addTag({ tag }: TagOption) {
    onAddTag(tag.name);
  }

  function chooseBook({ book }: BookOption) {
    onChooseBook(book);
  }

  function renderTagOption({ tag, postCount }: TagOption) {
    return (
      <span className="flex justify-between gap-3">
        <span className="truncate">{tag.name}</span>
        <span className="text-neutral-500">{postCount}</span>
      </span>
    );
  }

  function renderBookOption({ book, postCount }: BookOption) {
    const authors = book.authorNames.join(', ');

    return (
      <span className="flex justify-between gap-3">
        <span className="min-w-0">
          <span className="block truncate font-medium">{book.title}</span>
          <span className="block truncate text-neutral-500">{authors}</span>
        </span>
        <span className="text-neutral-500">{postCount}</span>
      </span>
    );
  }

  function chooseType(event: ChangeEvent<HTMLSelectElement>) {
    const chosen = event.target.value;
    onChooseType(chosen === '' ? undefined : (chosen as PostType));
  }

  function chooseVisibility(event: ChangeEvent<HTMLSelectElement>) {
    const chosen = event.target.value;
    onChooseVisibility(chosen === '' ? undefined : (chosen as Visibility));
  }
}

function keyOfTagOption({ tag }: TagOption) {
  return String(tag.id);
}

function nameOfTagOption({ tag }: TagOption) {
  return tag.name;
}

function keyOfBookOption({ book }: BookOption) {
  return book.openLibraryKey;
}

function textOfBookOption({ book }: BookOption) {
  return `${book.title} ${book.authorNames.join(' ')}`;
}

type ProfilePostFiltersProps = {
  address: ProfilePostsAddress;
  bookTitle: string | undefined;
  tagOptions: TagOption[];
  bookOptions: BookOption[];
  /** Adds the pill of the posts' visibility, as on the user's own profile. */
  showsVisibility: boolean;
  onAddTag: (name: string) => void;
  onRemoveTag: (name: string) => void;
  onChooseBook: (book: Book) => void;
  onRemoveBook: () => void;
  onChooseArea: (area: BookArea | undefined) => void;
  onChooseVisibility: (visibility: Visibility | undefined) => void;
  onChooseType: (type: PostType | undefined) => void;
};
