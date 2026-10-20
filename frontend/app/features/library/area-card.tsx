import type { Book, BookArea } from '~/api/generated';
import { BOOK_AREA_NAMES } from '~/features/book/book-area-names';
import { BookCover } from '~/features/book/book-cover';

type AreaCardProps = { area: BookArea; book: Book };

/** An area, shown by the cover of one of its books, standing up from a gray tile. */
export function AreaCard({ area, book }: AreaCardProps) {
  const name = BOOK_AREA_NAMES[area];

  return (
    <article>
      <div className="relative flex justify-center">
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 rounded-2xl bg-library-tile" />
        <div className="relative w-1/2">
          <BookCover title={book.title} coverUrl={book.coverUrl} />
        </div>
      </div>
      <h3 className="mt-6 text-center text-xl font-bold sm:text-2xl">{name}</h3>
    </article>
  );
}
