import { UserGroupIcon } from '@heroicons/react/24/outline';
import { EmptyState } from '~/components/ui/empty-state';
import { ErrorAlert } from '~/components/ui/error-alert';
import { LoadMore } from '~/components/ui/load-more';
import { Spinner } from '~/components/ui/spinner';
import { FollowingRow } from './following-row';
import { useFollowingList } from './following-list.hook';

export function FollowingList({ onFollowedChange }: FollowingListProps) {
  const { listState, unfollowedIds, loadMore, showFollowed } = useFollowingList(onFollowedChange);
  const isLoading = listState.status === 'loading';
  const users = listState.status === 'loaded' ? listState.users : [];
  const hasNoUsers = listState.status === 'loaded' && users.length === 0;
  const hasMore = listState.status === 'loaded' && listState.hasMore;
  const isLoadingMore = listState.status === 'loaded' && listState.isLoadingMore;
  const errorMessage = listState.status === 'failed' ? listState.message : undefined;

  return (
    <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
      {isLoading && (
        <Spinner className="py-8 text-sm text-neutral-500">Loading who you follow…</Spinner>
      )}
      {hasNoUsers && (
        <EmptyState icon={<UserGroupIcon />} title="You follow no one yet">
          The readers you follow will show here.
        </EmptyState>
      )}
      {errorMessage && <ErrorAlert>{errorMessage}</ErrorAlert>}
      <ul className="divide-y divide-neutral-100">
        {users.map((followedUser) => (
          <FollowingRow
            key={followedUser.user.id}
            followedUser={followedUser}
            isFollowed={!unfollowedIds.has(followedUser.user.id)}
            onShowFollowed={showFollowed}
          />
        ))}
      </ul>
      {hasMore && (
        <LoadMore
          label="Show more"
          loadingLabel="Loading more…"
          isLoading={isLoadingMore}
          onLoadMore={loadMore}
        />
      )}
    </div>
  );
}

type FollowingListProps = { onFollowedChange: (isFollowed: boolean) => void };
