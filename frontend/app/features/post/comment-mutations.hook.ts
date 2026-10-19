import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { unwrapOrThrow } from '~/api/query';
import { notify } from '~/components/notify';
import type { Comment } from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { useAuth } from '~/features/auth/auth-provider';
import { commentsErrorMessage } from './comment-error-message';
import { addComment, setCommentLiked } from './comment.data';
import {
  postCommentsKey,
  repliesKey,
  setLikeInPages,
  type CommentsData,
  type CommentsFailure,
} from './comment.queries';

/** Writes a comment on a post, or a reply to `parentCommentId`, then reloads what it changes. */
export function useAddComment(postId: number, parentCommentId: number | null) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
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

  /** The new comment lands where the pages put it, and a reply changes its comment's count. */
  function reloadCommentsAround() {
    const keys: QueryKey[] = [postCommentsKey(user?.id, postId)];
    if (parentCommentId !== null) keys.push(repliesKey(user?.id, parentCommentId));

    return Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  }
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

function notifyFailure(error: CommentsFailure) {
  notify.error(commentsErrorMessage(error));
}
