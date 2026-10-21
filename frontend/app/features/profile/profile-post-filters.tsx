import type { ChangeEvent } from 'react';
import type { Book, BookArea, PostType, Visibility } from '~/api/generated';
import { PillSelect } from '~/components/ui/pill-select';
import { VISIBILITY_OPTIONS } from '~/features/post/visibility-options';
import { BookAreaSelect } from '~/features/post-filters/book-area-select';
import { ChosenTagsAndBook } from '~/features/post-filters/chosen-tags-and-book';
import { hasChosenTagsOrBook } from '~/features/post-filters/post-match-address';
import { TagAndBookPickers } from '~/features/post-filters/tag-and-book-pickers';
import { POST_TYPE_NAMES, type ProfilePostsAddress } from './profile-posts-address';

type ProfilePostFiltersProps = {
  address: ProfilePostsAddress;
  bookTitle: string | undefined;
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

/**
 * A row of pills: the type of the posts, who sees them, the area of their books, and a search
 * for a tag and for a book to add. The chosen tags and book show under them.
 */
export function ProfilePostFilters({
  address,
  bookTitle,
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
        <TagAndBookPickers onAddTag={onAddTag} onChooseBook={onChooseBook} />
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

  function chooseType(event: ChangeEvent<HTMLSelectElement>) {
    const chosen = event.target.value;
    onChooseType(chosen === '' ? undefined : (chosen as PostType));
  }

  function chooseVisibility(event: ChangeEvent<HTMLSelectElement>) {
    const chosen = event.target.value;
    onChooseVisibility(chosen === '' ? undefined : (chosen as Visibility));
  }
}
