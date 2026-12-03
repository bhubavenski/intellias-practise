import { ChosenFilter } from '~/components/ui/chosen-filter';

/** The chosen tags and book, as pills that remove them. */
export function ChosenTagsAndBook({
  tagNames,
  bookKey,
  bookTitle,
  onRemoveTag,
  onRemoveBook,
}: ChosenTagsAndBookProps) {
  const bookLabel = bookTitle ?? 'A book';

  return (
    <ul aria-label="Chosen filters" className="flex flex-wrap gap-2">
      {tagNames.map((name) => (
        <li key={name}>
          <ChosenFilter
            label={name}
            removeLabel={`Remove the tag ${name}`}
            onRemove={() => onRemoveTag(name)}
          />
        </li>
      ))}
      {bookKey && (
        <li>
          <ChosenFilter
            label={bookLabel}
            removeLabel={`Remove the book ${bookLabel}`}
            onRemove={onRemoveBook}
          />
        </li>
      )}
    </ul>
  );
}

type ChosenTagsAndBookProps = {
  tagNames: string[];
  bookKey: string | undefined;
  bookTitle: string | undefined;
  onRemoveTag: (name: string) => void;
  onRemoveBook: () => void;
};
