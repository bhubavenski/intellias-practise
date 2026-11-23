import { Link } from 'react-router';
import type { BookListItem } from '~/api/generated';
import { BookCover } from '~/features/book/book-cover';
import { StarRating } from '~/features/book/star-rating';

/** A book of the list, its cover standing up from a gray tile as an area's does. */
export function BookTile({ book }: BookTileProps) {
  const { title, authorNames, coverUrl, rating, openLibraryKey } = book;
  const bookPath = `/books/${openLibraryKey}`;
  const authors = authorNames.join(', ');
  const average = rating.average;
  const averageText = average?.toFixed(1);
  const reviewCountText = rating.count === 1 ? '1 review' : `${rating.count} reviews`;

  return (
    <article className="relative">
      <div className="relative flex justify-center">
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 rounded-2xl bg-library-tile" />
        <div className="relative w-1/2">
          <BookCover title={title} coverUrl={coverUrl} />
        </div>
      </div>
      <h3 className="mt-6 text-center text-lg leading-snug font-bold wrap-anywhere sm:text-xl">
        <Link to={bookPath} className="after:absolute after:inset-0 hover:underline">
          {title}
        </Link>
      </h3>
      <p className="mt-1 line-clamp-1 text-center text-library-muted">{authors}</p>
      <p className="mt-2 flex items-center justify-center gap-2 text-sm text-library-muted">
        {average !== null && <StarRating score={average} />}
        {averageText && <span className="font-semibold text-library-ink">{averageText}</span>}
        <span>{averageText ? reviewCountText : 'No reviews yet'}</span>
      </p>
    </article>
  );
}

type BookTileProps = { book: BookListItem };
