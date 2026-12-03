import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  CreatePostError,
  GetPostError,
  LikePostError,
  Post,
  RefreshError,
  UnlikePostError,
} from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { usePostDeletion } from './post-deletion.hook';
import { fetchPost, repostPost, setPostLiked } from './post.data';

const SESSION_ENDED = 'Your session has ended. Log out and log in again to see the post.';

/**
 * Loads the post of `postId` once it's known, and likes and reposts it. Its author deletes it, and
 * goes on to their profile.
 */
export function usePostPage(postId: number | undefined) {
  const navigate = useNavigate();
  const { postState, setPostState } = useLoadedPost(postId);
  const [repostState, setRepostState] = useState<RepostState>({
    status: 'idle',
  });
  // The same for every attempt to repost the post shown, so that a retry reposts it once.
  const repostKey = useRef(crypto.randomUUID());
  const likeMutation = useMutation<void, LikeError, LikeChange>({
    mutationFn: ({ postId, isLiked }) =>
      unwrapOrThrow(withFreshAccessToken(() => setPostLiked(postId, isLiked))),
    // A second click waits for the first, so that the API ends up as the last click left it.
    scope: { id: `post-like-${postId}` },
    onMutate: ({ postId, isLiked }) => showLike(postId, isLiked),
    onError: (error, { postId, isLiked }) => {
      showLike(postId, !isLiked);
      notify.error(likeErrorMessage(error));
    },
  });

  const deletion = usePostDeletion(showOwnPosts);

  useEffect(forgetRepost, [postId]);

  return { postState, repostState, repost, setLiked, deletion };

  function showOwnPosts() {
    navigate('/profile?tab=posts');
  }

  function forgetRepost() {
    setRepostState({ status: 'idle' });
    repostKey.current = crypto.randomUUID();
  }

  /** Shows the like at once; the API is told after. */
  function setLiked(isLiked: boolean) {
    if (postId === undefined) return;

    likeMutation.mutate({ postId, isLiked });
  }

  /** Changes nothing once the page shows another post. */
  function showLike(likedPostId: number, isLiked: boolean) {
    setPostState((state) => {
      if (state.status !== 'loaded' || state.post.id !== likedPostId) return state;
      if (state.post.likedByMe === isLiked) return state;

      const likeCount = state.post.likeCount + (isLiked ? 1 : -1);
      return { status: 'loaded', post: { ...state.post, likedByMe: isLiked, likeCount } };
    });
  }

  function repost() {
    if (postId === undefined) return;

    setRepostState({ status: 'reposting' });
    withFreshAccessToken(() => repostPost(postId, repostKey.current)).match(
      () => setRepostState({ status: 'reposted' }),
      (error) => {
        setRepostState({ status: 'idle' });
        notify.error(repostErrorMessage(error));
      }
    );
  }
}

/** Loads the post of `postId` once it's known, again whenever it changes. */
export function useLoadedPost(postId: number | undefined) {
  const [postState, setPostState] = useState<PostState>({ status: 'loading' });

  useEffect(loadPost, [postId]);

  return { postState, setPostState };

  function loadPost() {
    if (postId === undefined) return;

    // A post that arrives after the page moved on to another post is dropped.
    let isCurrent = true;
    setPostState({ status: 'loading' });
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
}

/** The post id in a page's path, which is a positive integer. */
export function postIdFromPath(id: string | undefined): number | undefined {
  return id !== undefined && /^[1-9]\d*$/.test(id) ? Number(id) : undefined;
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
    case 'INVALID_HEADERS':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'IMAGE_IN_USE':
    case 'UNKNOWN_IMAGE':
    case 'IMAGE_SERVICE_UNAVAILABLE':
    case 'UNKNOWN_BOOK':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}

function likeErrorMessage(error: LikeError): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'POST_NOT_FOUND':
      return 'This post is gone.';
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return 'Your session has ended. Log out and log in again to like the post.';
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}

export type PostState =
  | { status: 'loading' }
  | { status: 'loaded'; post: Post }
  | { status: 'not-found' }
  | { status: 'failed'; message: string };

export type RepostState = { status: 'idle' } | { status: 'reposting' } | { status: 'reposted' };

type LikeError = LikePostError | UnlikePostError | RefreshError | CallError;

type LikeChange = { postId: number; isLiked: boolean };
