import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { unwrapOrThrow } from '~/api/query';
import { notify } from '~/components/notify';
import type { Comment } from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { useAuth } from '~/features/auth/auth-provider';
import { commentsErrorMessage } from './comment-error-message';
import { addComment, editComment, removeComment, setCommentLiked } from './comment.data';
import {
  postCommentsKey,
  repliesKey,
  setLikeInPages,
  type CommentsData,
  type CommentsFailure,
} from './comment.queries';

/** Writes a comment on a post, or a reply to `parentCommentId`, then reloads what it changes. */
export function useAddComment(postId: number, parentCommentId: number | null) {
  const reloadCommentsAround = useReloadCommentsAround(postId, parentCommentId);
  const mutation = useMutation<Comment, CommentsFailure, string>({
    mutationFn: (text) =>
      unwrapOrThrow(withFreshAccessToken(() => addComment(postId, { text, parentCommentId }))),
    onSuccess: reloadCommentsAround,
    onError: notifyFailure,
  });

  return { addComment: write, isSending: mutation.isPending };

  function write(text: string, onAdded: () => void) {
    mutation.mutate(text, { onSuccess: onAdded });
  }
}

/** Replaces the text of a comment of the user's, then reloads the list that shows it. */
export function useEditComment({ id, postId, parentCommentId }: Comment) {
  const reloadCommentsAround = useReloadCommentsAround(postId, parentCommentId);
  const mutation = useMutation<Comment, CommentsFailure, string>({
    mutationFn: (text) => unwrapOrThrow(withFreshAccessToken(() => editComment(id, text))),
    onSuccess: reloadCommentsAround,
    onError: notifyFailure,
  });

  return { editComment: write, isSaving: mutation.isPending };

  function write(text: string, onEdited: () => void) {
    mutation.mutate(text, { onSuccess: onEdited });
  }
}

/**
 * Deletes a comment of the user's with its replies, then reloads the list that showed it.
 * `onDeleted` runs even though the reload removes the comment, and its component, first.
 */
export function useDeleteComment({ id, postId, parentCommentId }: Comment, onDeleted?: () => void) {
  const reloadCommentsAround = useReloadCommentsAround(postId, parentCommentId);
  const mutation = useMutation<void, CommentsFailure>({
    mutationFn: () => unwrapOrThrow(withFreshAccessToken(() => removeComment(id))),
    onSuccess: async () => {
      await reloadCommentsAround();
      onDeleted?.();
    },
    onError: notifyFailure,
  });

  return { deleteComment: mutation.mutate, isDeleting: mutation.isPending };
}

/** Likes or unlikes a comment at once, and takes the change back if the API refuses it. */
export function useCommentLike({ id, postId, parentCommentId }: Comment) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const queryKey =
    parentCommentId === null
      ? postCommentsKey(user?.id, postId)
      : repliesKey(user?.id, parentCommentId);
  const mutation = useMutation<void, CommentsFailure, boolean>({
    mutationFn: (isLiked) =>
      unwrapOrThrow(withFreshAccessToken(() => setCommentLiked(id, isLiked))),
    // A second click waits for the first, so that the API ends up as the last click left it.
    scope: { id: `comment-like-${id}` },
    onMutate: async (isLiked) => {
      await queryClient.cancelQueries({ queryKey });
      setLike(isLiked);
    },
    onError: (error, isLiked) => {
      setLike(!isLiked);
      notifyFailure(error);
    },
  });

  return { setLiked: mutation.mutate };

  function setLike(isLiked: boolean) {
    queryClient.setQueryData<CommentsData>(
      queryKey,
      (data) => data && setLikeInPages(data, id, isLiked)
    );
  }
}

/** What a change to a comment alters: the comments of the post, and the replies of its parent. */
function useReloadCommentsAround(postId: number, parentCommentId: number | null) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return reloadCommentsAround;

  function reloadCommentsAround() {
    const keys: QueryKey[] = [postCommentsKey(user?.id, postId)];
    if (parentCommentId !== null) keys.push(repliesKey(user?.id, parentCommentId));

    return Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  }
}

function notifyFailure(error: CommentsFailure) {
  notify.error(commentsErrorMessage(error));
}
