import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { EmptyState } from '~/components/ui/empty-state';
import { MatchesHeading } from './matches-heading';
import { ReaderFilters } from './reader-filters';
import { ReaderMatches } from './reader-matches';
import type { useReaderList } from './readers.hook';

type ReaderListPageProps = { list: ReturnType<typeof useReaderList> };

/**
 * The readers whose name matches the search: first those with every interest and author chosen,
 * then, on request, those with some of them.
 */
export function ReaderListPage({ list }: ReaderListPageProps) {
  const { address, exact, partial } = list;
  const { tagNames, authorKeys } = address;
  const hasNoExactMatch = exact.status === 'loaded' && exact.users.length === 0;
  const hasNoPartialMatch = partial?.status === 'loaded' && partial.users.length === 0;
  const showsNoOtherReader = hasNoExactMatch && !list.isFiltered;
  const showsNoMatch = hasNoExactMatch && list.isFiltered && !list.splitsMatches;
  const showsNoExactMatch = hasNoExactMatch && list.splitsMatches;
  const exactHeadingId = list.splitsMatches ? 'exact-matches-heading' : undefined;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
      <h1 className="text-3xl font-bold tracking-tight text-neutral-950">Readers</h1>
      <div className="mt-8 max-w-3xl">
        <ReaderFilters
          address={address}
          authorNames={list.authorNames}
          onSearch={list.search}
          onAddTag={list.addTag}
          onRemoveTag={list.removeTag}
          onAddAuthor={list.addAuthor}
          onRemoveAuthor={list.removeAuthor}
        />
      </div>
      <section aria-labelledby={exactHeadingId} className="mt-10">
        {exactHeadingId && <MatchesHeading id={exactHeadingId} title="Exact matches" />}
        {showsNoOtherReader && (
          <div className="mt-10">
            <EmptyState icon={<MagnifyingGlassIcon />} title="No other readers yet">
              The readers who join the community show here.
            </EmptyState>
          </div>
        )}
        {showsNoMatch && (
          <div className="mt-10">
            <EmptyState icon={<MagnifyingGlassIcon />} title="No readers match">
              Try another name.{' '}
              <button
                type="button"
                onClick={list.clearFilters}
                className="cursor-pointer font-medium text-neutral-900 underline underline-offset-4"
              >
                Clear the search
              </button>
            </EmptyState>
          </div>
        )}
        {showsNoExactMatch && (
          <p className="mt-4 text-neutral-500">No reader has every interest and author chosen.</p>
        )}
        <ReaderMatches
          matches={exact}
          chosenTagNames={tagNames}
          chosenAuthorKeys={authorKeys}
          onLoadMore={list.loadMoreExact}
        />
      </section>
      {list.canOpenPartial && (
        <div className="flex justify-center py-8">
          <button
            type="button"
            onClick={list.openPartial}
            className="h-10 cursor-pointer rounded-full border border-neutral-300 px-5 text-sm text-neutral-900 transition hover:border-neutral-900"
          >
            See partial matches
          </button>
        </div>
      )}
      {partial && (
        <section aria-labelledby="partial-matches-heading" className="mt-12">
          <MatchesHeading id="partial-matches-heading" title="Partial matches" />
          {hasNoPartialMatch && (
            <p className="mt-4 text-neutral-500">No reader has some of them either.</p>
          )}
          <ReaderMatches
            matches={partial}
            chosenTagNames={tagNames}
            chosenAuthorKeys={authorKeys}
            onLoadMore={list.loadMorePartial}
          />
        </section>
      )}
    </div>
  );
}
