import type { Book } from '~/api/generated';
import { BookAreas } from './book-areas';
import { LibrarySearch } from './library-search';
import type { AreaPreview } from './library.sample';
import { RecommendedBooks } from './recommended-books';

type LibraryPageProps = { recommendedBooks: Book[]; areaPreviews: AreaPreview[] };

/**
 * The backdrop ends halfway down the recommended covers: its bottom is a fixed distance above the
 * end of the part it's behind, which ends with the covers.
 */
export function LibraryPage({ recommendedBooks, areaPreviews }: LibraryPageProps) {
  return (
    <div className="font-library text-library-ink">
      <div className="relative">
        <div aria-hidden className="absolute inset-x-0 top-0 bottom-52 flex">
          <div className="flex-1 rounded-bl-[5rem] bg-library-backdrop lg:rounded-bl-[9rem]" />
          <div className="hidden w-[31%] bg-library-backdrop-side lg:block" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 pt-10 sm:px-8 lg:pt-16">
          <h1 className="font-library-title text-5xl font-bold sm:text-6xl">Discover</h1>
          <div className="mt-10 max-w-4xl lg:mt-16">
            <LibrarySearch />
          </div>
          <div className="mt-16 lg:mt-28">
            <RecommendedBooks books={recommendedBooks} />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-8 lg:pb-28">
        <BookAreas previews={areaPreviews} />
      </div>
    </div>
  );
}
