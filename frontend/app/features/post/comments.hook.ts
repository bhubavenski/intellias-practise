import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { Comment } from '~/api/generated';
import { notify } from '~/components/notify';
import { useAuth } from '~/features/auth/auth-provider';
import { commentsErrorMessage } from './comment-error-message';
import { postCommentsOptions, repliesOptions, type CommentPagesOptions } from './comment.queries';

export type CommentList = {
  status: 'loading' | 'loaded' | 'failed';
  comments: Comment[];
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => void;
};

/** The comments on a post, a page at a time, the oldest first. */
export function usePostComments(postId: number): CommentList {
  const { user } = useAuth();

  return useCommentList(postCommentsOptions(user?.id, postId), user !== undefined);
}

/** The replies to a comment, loaded once `isWanted`. */
export function useReplies(commentId: number, isWanted: boolean): CommentList {
  const { user } = useAuth();

  return useCommentList(repliesOptions(user?.id, commentId), isWanted && user !== undefined);
}

function useCommentList(options: CommentPagesOptions, isEnabled: boolean): CommentList {
  const query = useInfiniteQuery({ ...options, enabled: isEnabled });
  const comments = query.data?.pages.flatMap((page) => page.comments) ?? [];

  useEffect(notifyFailure, [query.errorUpdatedAt]);

  return {
    status: getStatus(),
    comments,
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    loadMore,
  };

  function notifyFailure() {
    if (query.error) notify.error(commentsErrorMessage(query.error));
  }

  function getStatus(): CommentList['status'] {
    if (query.data) return 'loaded';
    return query.isError ? 'failed' : 'loading';
  }

  function loadMore() {
    void query.fetchNextPage();
  }
}
