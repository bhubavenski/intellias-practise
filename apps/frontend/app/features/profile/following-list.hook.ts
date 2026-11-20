import { useEffect, useState } from 'react';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { FollowedUser, ListFollowingError, RefreshError } from '~/api/generated';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchFollowing } from './profile.data';

export type FollowingListState =
  | { status: 'loading' }
  | { status: 'loaded'; users: FollowedUser[]; hasMore: boolean; isLoadingMore: boolean }
  | { status: 'failed'; message: string };

/**
 * The users that the signed-in user follows, a page at a time. A user unfollowed from the list
 * stays in it, so that they can be followed again; `onFollowedChange` hears of every change.
 */
export function useFollowingList(onFollowedChange: (isFollowed: boolean) => void) {
  const [listState, setListState] = useState<FollowingListState>({ status: 'loading' });
  const [unfollowedIds, setUnfollowedIds] = useState<ReadonlySet<number>>(new Set());

  useEffect(loadFirstPage, []);

  return { listState, unfollowedIds, loadMore, showFollowed };

  function loadFirstPage() {
    // A page that arrives after the list closed is dropped.
    let isCurrent = true;
    withFreshAccessToken(() => fetchFollowing(0)).match(
      ({ users, nextOffset }) => {
        if (isCurrent) setListState(loadedState(users, nextOffset));
      },
      (error) => {
        if (isCurrent) setListState({ status: 'failed', message: listErrorMessage(error) });
      }
    );

    return () => {
      isCurrent = false;
    };
  }

  function loadMore() {
    if (listState.status !== 'loaded' || !listState.hasMore || listState.isLoadingMore) return;

    const shown = listState.users;
    // The users unfollowed meanwhile are no longer in the API's list, so the next page starts
    // that many places earlier.
    const offset = shown.length - unfollowedIds.size;
    setListState({ ...listState, isLoadingMore: true });
    withFreshAccessToken(() => fetchFollowing(offset)).match(
      ({ users, nextOffset }) => {
        // A user followed again moved to the top of the API's list, and may come back on a page.
        const shownIds = new Set(shown.map(({ user }) => user.id));
        const newUsers = users.filter(({ user }) => !shownIds.has(user.id));
        setListState(loadedState([...shown, ...newUsers], nextOffset));
      },
      (error) => {
        // The users already shown stay, and the next page can be asked for again.
        setListState({ ...listState, isLoadingMore: false });
        notify.error(listErrorMessage(error));
      }
    );
  }

  function showFollowed(userId: number, isFollowed: boolean) {
    const isShownFollowed = !unfollowedIds.has(userId);
    if (isShownFollowed === isFollowed) return;

    setUnfollowedIds((current) => {
      const next = new Set(current);
      if (isFollowed) next.delete(userId);
      else next.add(userId);
      return next;
    });
    onFollowedChange(isFollowed);
  }
}

function loadedState(users: FollowedUser[], nextOffset: number | null): FollowingListState {
  return { status: 'loaded', users, hasMore: nextOffset !== null, isLoadingMore: false };
}

function listErrorMessage(error: ListFollowingError | RefreshError | CallError): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return 'Your session has ended. Log out and log in again to see who you follow.';
    case 'INVALID_QUERY':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}
