import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { DeletePostError, Post, RefreshError } from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { feedKey } from '~/features/feed/feed.queries';
import { removePost } from './post.data';

/**
 * Asks to confirm the deletion of one of the user's posts, then deletes it. The dialog stays open
 * when the deletion fails, so that it can be tried again.
 */
export function usePostDeletion(onDeleted: (post: Post) => void) {
  const queryClient = useQueryClient();
  const [postToDelete, setPostToDelete] = useState<Post>();
  const deletion = useMutation<void, DeletionError, Post>({
    mutationFn: (post) => unwrapOrThrow(withFreshAccessToken(() => removePost(post.id))),
    onSuccess: showDeleted,
    onError: (error) => notify.error(deletionErrorMessage(error)),
  });

  return {
    postToDelete,
    isDeleting: deletion.isPending,
    askToDelete: setPostToDelete,
    cancelDeletion,
    confirmDeletion,
  };

  function cancelDeletion() {
    if (!deletion.isPending) setPostToDelete(undefined);
  }

  function confirmDeletion() {
    if (postToDelete) deletion.mutate(postToDelete);
  }

  function showDeleted(_: void, post: Post) {
    setPostToDelete(undefined);
    // Only the author deletes a post, so the feeds to load again are theirs.
    queryClient.invalidateQueries({ queryKey: feedKey(post.author.id) });
    onDeleted(post);
  }
}

function deletionErrorMessage(error: DeletionError): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'POST_NOT_FOUND':
      return 'This post is gone.';
    case 'NOT_POST_AUTHOR':
      return 'You can delete only your own posts.';
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return 'Your session has ended. Log out and log in again to delete the post.';
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}

type DeletionError = DeletePostError | RefreshError | CallError;
