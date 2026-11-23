import { ErrorAlert } from '~/components/ui/error-alert';
import { LoadMore } from '~/components/ui/load-more';
import { Spinner } from '~/components/ui/spinner';
import { ReaderCard } from './reader-card';
import type { MatchedReaders } from './readers.hook';

/** A grid of readers, a page at a time, while it loads, or why it failed. */
export function ReaderMatches({
  matches,
  chosenTagNames,
  chosenAuthorKeys,
  onLoadMore,
}: ReaderMatchesProps) {
  const showsMore = matches.status === 'loaded' && matches.hasMore;
  const isLoadingMore = matches.status === 'loaded' && matches.isLoadingMore;

  return (
    <>
      {matches.status === 'loading' && (
        <Spinner className="mt-10 text-neutral-500">Loading the readers…</Spinner>
      )}
      {matches.status === 'failed' && <ErrorAlert className="mt-10">{matches.message}</ErrorAlert>}
      {matches.status === 'loaded' && (
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {matches.users.map((item) => (
            <li key={item.user.id}>
              <ReaderCard
                item={item}
                chosenTagNames={chosenTagNames}
                chosenAuthorKeys={chosenAuthorKeys}
              />
            </li>
          ))}
        </ul>
      )}
      {showsMore && (
        <LoadMore
          label="Show more readers"
          loadingLabel="Loading more readers…"
          isLoading={isLoadingMore}
          onLoadMore={onLoadMore}
        />
      )}
    </>
  );
}

type ReaderMatchesProps = {
  matches: MatchedReaders;
  chosenTagNames: string[];
  chosenAuthorKeys: string[];
  onLoadMore: () => void;
};
