import type { BookArea, BookListItem } from '~/api/generated';
import { ErrorAlert } from '~/components/ui/error-alert';
import { Spinner } from '~/components/ui/spinner';
import { AreaCard } from './area-card';
import type { Loaded } from './library.hook';
import { LibrarySectionHeader } from './library-section-header';

export type AreaSummary = { area: BookArea; bookCount: number; topBook: BookListItem | null };

type BookAreasProps = { areas: Loaded<AreaSummary[]> };

export function BookAreas({ areas }: BookAreasProps) {
  return (
    <section aria-labelledby="book-areas-heading">
      <LibrarySectionHeader id="book-areas-heading" title="Areas" />
      {areas.status === 'loading' && <Spinner className="mt-10">Loading the areas…</Spinner>}
      {areas.status === 'failed' && <ErrorAlert className="mt-10">{areas.message}</ErrorAlert>}
      {areas.status === 'loaded' && (
        <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-14 sm:mt-14 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-14">
          {areas.data.map((summary) => (
            <li key={summary.area}>
              <AreaCard
                area={summary.area}
                bookCount={summary.bookCount}
                topBook={summary.topBook}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
