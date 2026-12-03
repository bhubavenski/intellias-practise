import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';

/** The pages' numbers: the first, the last, and those next to the current one, with "…" between. */
export function BookPages({ page, pageCount, onGoToPage }: BookPagesProps) {
  const items = listPageItems(page, pageCount);
  const isFirst = page === 1;
  const isLast = page === pageCount;

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-2">
      <button
        type="button"
        aria-label="Previous page"
        disabled={isFirst}
        onClick={goToPrevious}
        className={ARROW_CLASS_NAME}
      >
        <ChevronLeftIcon aria-hidden className="size-5" />
      </button>
      {items.map((item) =>
        item.kind === 'gap' ? (
          <span key={item.key} className="px-1 text-library-muted">
            …
          </span>
        ) : (
          <button
            key={item.key}
            type="button"
            aria-current={item.page === page ? 'page' : undefined}
            onClick={() => onGoToPage(item.page)}
            className={pageClassName(item.page)}
          >
            {item.page}
          </button>
        )
      )}
      <button
        type="button"
        aria-label="Next page"
        disabled={isLast}
        onClick={goToNext}
        className={ARROW_CLASS_NAME}
      >
        <ChevronRightIcon aria-hidden className="size-5" />
      </button>
    </nav>
  );

  function goToPrevious() {
    onGoToPage(page - 1);
  }

  function goToNext() {
    onGoToPage(page + 1);
  }

  function pageClassName(itemPage: number) {
    const colors =
      itemPage === page
        ? 'bg-library-accent text-white'
        : 'bg-white text-library-ink shadow-soft hover:bg-neutral-50';
    return `${SQUARE_CLASS_NAME} font-semibold ${colors}`;
  }
}

/** 1 … 4 5 6 … 12: the first and the last page, and the pages next to the current one. */
function listPageItems(page: number, pageCount: number): PageItem[] {
  const shown = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((shownPage) => shownPage >= 1 && shownPage <= pageCount)
    .sort((a, b) => a - b);

  const items: PageItem[] = [];
  shown.forEach((shownPage, index) => {
    const previous = shown[index - 1];
    if (previous !== undefined && shownPage - previous > 1) {
      items.push({ kind: 'gap', key: `gap-${shownPage}` });
    }
    items.push({ kind: 'page', page: shownPage, key: `page-${shownPage}` });
  });
  return items;
}

const SQUARE_CLASS_NAME = 'grid size-11 cursor-pointer place-items-center rounded-xl transition';

const ARROW_CLASS_NAME = `${SQUARE_CLASS_NAME} bg-white shadow-soft hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40`;

type BookPagesProps = { page: number; pageCount: number; onGoToPage: (page: number) => void };

type PageItem = { kind: 'page'; page: number; key: string } | { kind: 'gap'; key: string };
