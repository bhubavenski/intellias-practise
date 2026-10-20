import { Link } from 'react-router';
import type { BookArea, BookListItem } from '~/api/generated';
import { BOOK_AREA_NAMES } from '~/features/book/book-area-names';
import { BookCover } from '~/features/book/book-cover';
import { bookListPath } from './book-list-address';

type AreaCardProps = { area: BookArea; bookCount: number; topBook: BookListItem | null };

/** An area, shown by the cover of its best rated book standing up from a gray tile. */
export function AreaCard({ area, bookCount, topBook }: AreaCardProps) {
  const name = BOOK_AREA_NAMES[area];
  const areaPath = bookListPath({ area });
  const bookCountText = bookCount === 1 ? '1 book' : `${bookCount} books`;

  return (
    <article className="relative">
      <div className="relative flex justify-center">
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 rounded-2xl bg-library-tile" />
        <div className="relative w-1/2">
          {topBook ? (
            <BookCover title={topBook.title} coverUrl={topBook.coverUrl} />
          ) : (
            <div aria-hidden className="aspect-[2/3] w-full" />
          )}
        </div>
      </div>
      <h3 className="mt-6 text-center text-xl font-bold sm:text-2xl">
        <Link to={areaPath} className="after:absolute after:inset-0 hover:underline">
          {name}
        </Link>
      </h3>
      <p className="mt-1 text-center text-library-muted">{bookCountText}</p>
    </article>
  );
}
