import { useEffect, useState } from 'react';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { CreatePostError, GetPostError, Post, RefreshError } from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchPost, repostPost } from './post.data';

export type PostState =
  | { status: 'loading' }
  | { status: 'loaded'; post: Post }
  | { status: 'not-found' }
  | { status: 'failed'; message: string };

export type RepostState =
  | { status: 'idle' }
  | { status: 'reposting' }
  | { status: 'reposted' }
  | { status: 'failed'; message: string };

const SESSION_ENDED = 'Your session has ended. Log out and log in again to see the post.';

/** Loads the post of `postId` once it's known, and reposts it. */
export function usePostPage(postId: number | undefined) {
  const [postState, setPostState] = useState<PostState>({ status: 'loading' });
  const [repostState, setRepostState] = useState<RepostState>({
    status: 'idle',
  });

  useEffect(loadPost, [postId]);

  return { postState, repostState, repost };

  function loadPost() {
    if (postId === undefined) return;

    // A post that arrives after the page moved on to another post is dropped.
    let isCurrent = true;
    setPostState({ status: 'loading' });
    setRepostState({ status: 'idle' });
    withFreshAccessToken(() => fetchPost(postId)).match(
      (post) => {
        if (isCurrent) setPostState({ status: 'loaded', post });
      },
      (error) => {
        if (isCurrent) setPostState(failedPostState(error));
      }
    );

    return () => {
      isCurrent = false;
    };
  }

  function repost() {
    if (postId === undefined) return;

    setRepostState({ status: 'reposting' });
    withFreshAccessToken(() => repostPost(postId)).match(
      () => setRepostState({ status: 'reposted' }),
      (error) =>
        setRepostState({
          status: 'failed',
          message: repostErrorMessage(error),
        })
    );
  }
}

function failedPostState(error: GetPostError | RefreshError | CallError): PostState {
  if ('type' in error) return { status: 'failed', message: callErrorMessage(error) };

  switch (error.code) {
    case 'POST_NOT_FOUND':
      return { status: 'not-found' };
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return { status: 'failed', message: SESSION_ENDED };
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return { status: 'failed', message: SOMETHING_WENT_WRONG };
    default:
      return { status: 'failed', message: unknownErrorMessage(error) };
  }
}

function repostErrorMessage(error: CreatePostError | RefreshError | CallError): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'UNKNOWN_POST':
      return 'This post is gone.';
    case 'NOT_REPOSTABLE':
      return "This post can't be reposted.";
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return 'Your session has ended. Log out and log in again to repost.';
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'IMAGE_IN_USE':
    case 'UNKNOWN_IMAGE':
    case 'UNKNOWN_BOOK':
    case 'BOOK_CATALOG_UNAVAILABLE':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}
