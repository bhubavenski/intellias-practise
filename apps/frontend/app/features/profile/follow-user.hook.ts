import { useMutation } from '@tanstack/react-query';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { FollowUserError, RefreshError, UnfollowUserError } from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { setUserFollowed } from './profile.data';

/**
 * Follows and unfollows the user of `userId`. `showFollowed` shows the change at once, and again
 * the other way when the API refuses it.
 */
export function useFollowUser(
  userId: number | undefined,
  showFollowed: (userId: number, isFollowed: boolean) => void
) {
  const followMutation = useMutation<void, FollowError, FollowChange>({
    mutationFn: ({ userId, isFollowed }) =>
      unwrapOrThrow(withFreshAccessToken(() => setUserFollowed(userId, isFollowed))),
    // A second click waits for the first, so that the API ends up as the last click left it.
    scope: { id: `user-follow-${userId}` },
    onMutate: ({ userId, isFollowed }) => showFollowed(userId, isFollowed),
    onError: (error, { userId, isFollowed }) => {
      showFollowed(userId, !isFollowed);
      notify.error(followErrorMessage(error));
    },
  });

  return { setFollowed };

  function setFollowed(isFollowed: boolean) {
    if (userId === undefined) return;

    followMutation.mutate({ userId, isFollowed });
  }
}

function followErrorMessage(error: FollowError): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'USER_NOT_FOUND':
      return 'This reader no longer exists.';
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return 'Your session has ended. Log out and log in again to follow readers.';
    case 'CANNOT_FOLLOW_YOURSELF':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}

type FollowError = FollowUserError | UnfollowUserError | RefreshError | CallError;

type FollowChange = { userId: number; isFollowed: boolean };
