import { useEffect, useState } from 'react';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { ListUserPostsError, Post, RefreshError } from '~/api/generated';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchUserPosts } from './profile-posts.data';

export type PostsState =
  | { status: 'loading' }
  | { status: 'loaded'; posts: Post[] }
  | { status: 'failed' };

const SESSION_ENDED = 'Your session has ended. Log out and log in again to see the posts.';

/** Loads the newest page of the user's posts, and leaves out the ones deleted since. */
export function useUserPosts(userId: number) {
  const [postsState, setPostsState] = useState<PostsState>({ status: 'loading' });

  useEffect(loadPosts, [userId]);

  return { postsState, leaveOut };

  function leaveOut(deleted: Post) {
    setPostsState((state) => {
      if (state.status !== 'loaded') return state;
      return { status: 'loaded', posts: state.posts.filter((post) => post.id !== deleted.id) };
    });
  }

  function loadPosts() {
    // Posts that arrive after the page moved on to another user's are dropped.
    let isCurrent = true;
    setPostsState({ status: 'loading' });
    withFreshAccessToken(() => fetchUserPosts(userId)).match(
      (posts) => {
        if (isCurrent) setPostsState({ status: 'loaded', posts });
      },
      (error) => {
        if (!isCurrent) return;

        setPostsState({ status: 'failed' });
        notify.error(postsErrorMessage(error));
      }
    );

    return () => {
      isCurrent = false;
    };
  }
}

function postsErrorMessage(error: ListUserPostsError | RefreshError | CallError): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
    case 'USER_NOT_FOUND':
      return SESSION_ENDED;
    case 'INVALID_QUERY':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}
