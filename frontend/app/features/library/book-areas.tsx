import { AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline';
import { AreaCard } from './area-card';
import { LibrarySectionHeader } from './library-section-header';
import type { AreaPreview } from './library.sample';

type BookAreasProps = { previews: AreaPreview[] };

export function BookAreas({ previews }: BookAreasProps) {
  return (
    <section aria-labelledby="book-areas-heading">
      <LibrarySectionHeader
        id="book-areas-heading"
        title="Areas"
        action={
          <button
            type="button"
            aria-label="Filter"
            className="grid size-12 shrink-0 sm:size-16 cursor-pointer place-items-center rounded-2xl border-2 border-library-ink transition hover:bg-library-tile"
          >
            <AdjustmentsHorizontalIcon aria-hidden className="size-7" />
          </button>
        }
      />
      <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-14 sm:mt-14 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-14">
        {previews.map((preview) => (
          <li key={preview.area}>
            <AreaCard area={preview.area} book={preview.book} />
          </li>
        ))}
      </ul>
    </section>
  );
}
