import type { BookArea, BookListItem } from '~/api/generated';
import { BookAreas, type AreaSummary } from './book-areas';
import { LibraryBackdrop } from './library-backdrop';
import type { Loaded } from './library.hook';
import { LibrarySearch } from './library-search';
import { RecommendedBooks } from './recommended-books';

type LibraryPageProps = {
  recommendedBooks: Loaded<BookListItem[]>;
  areas: Loaded<AreaSummary[]>;
  onSearch: (query: string, area: BookArea | undefined) => void;
};

export function LibraryPage({ recommendedBooks, areas, onSearch }: LibraryPageProps) {
  return (
    <div className="font-library text-library-ink">
      <LibraryBackdrop>
        <h1 className="font-library-title text-5xl font-bold sm:text-6xl">Discover</h1>
        <div className="mt-10 max-w-4xl lg:mt-16">
          <LibrarySearch initialQuery="" initialArea={undefined} onSearch={onSearch} />
        </div>
        <div className="mt-16 lg:mt-28">
          <RecommendedBooks books={recommendedBooks} />
        </div>
      </LibraryBackdrop>
      <div className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-8 lg:pb-28">
        <BookAreas areas={areas} />
      </div>
    </div>
  );
}
