import { Link } from "react-router";
import type { Book } from "~/api/generated";

type PostBookLinkProps = { book: Book };

/** Above the card's stretched link to the post, so that it opens the book's page instead. */
export function PostBookLink({ book }: PostBookLinkProps) {
  const bookPath = `/books/${book.openLibraryKey}`;

  return (
    <p className="mt-3 text-sm text-black">
      Book:{" "}
      <Link
        to={bookPath}
        className="relative z-10 font-medium underline-offset-4 hover:underline"
      >
        {book.title}
      </Link>
    </p>
  );
}
