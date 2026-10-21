import { infiniteQueryOptions, type InfiniteData, type QueryKey } from '@tanstack/react-query';
import type { ResultAsync } from 'neverthrow';
import { unwrapOrThrow } from '~/api/query';
import type {
  CreateCommentError,
  DeleteCommentError,
  LikeCommentError,
  ListCommentsError,
  ListRepliesError,
  RefreshError,
  ReplaceCommentError,
  UnlikeCommentError,
} from '~/api/generated';
import type { CallError } from '~/api/errors';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchComments, fetchReplies, type CommentsPage } from './comment.data';

/** Every way that reading, writing, changing or liking comments can fail. */
export type CommentsFailure =
  | ListCommentsError
  | ListRepliesError
  | CreateCommentError
  | ReplaceCommentError
  | DeleteCommentError
  | LikeCommentError
  | UnlikeCommentError
  | RefreshError
  | CallError;

export type CommentsData = InfiniteData<CommentsPage, number | undefined>;

/*
 * The cached comments are the viewer's, with their likes, so the viewer is in every key: a
 * signed-in user never gets the cache of the one before.
 */

export function postCommentsKey(viewerId: number | undefined, postId: number) {
  return ['comments', viewerId, 'post', postId] as const;
}

export function repliesKey(viewerId: number | undefined, commentId: number) {
  return ['comments', viewerId, 'replies', commentId] as const;
}

export function postCommentsOptions(viewerId: number | undefined, postId: number) {
  return pagesOptions(postCommentsKey(viewerId, postId), (after) => fetchComments(postId, after));
}

export function repliesOptions(viewerId: number | undefined, commentId: number) {
  return pagesOptions(repliesKey(viewerId, commentId), (after) => fetchReplies(commentId, after));
}

export type CommentPagesOptions = ReturnType<typeof postCommentsOptions>;

/** The pages with the like of the comment set, or as they were when it already is. */
export function setLikeInPages(
  data: CommentsData,
  commentId: number,
  isLiked: boolean
): CommentsData {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      comments: page.comments.map((comment) => {
        if (comment.id !== commentId || comment.likedByMe === isLiked) return comment;
        return {
          ...comment,
          likedByMe: isLiked,
          likeCount: comment.likeCount + (isLiked ? 1 : -1),
        };
      }),
    })),
  };
}

function pagesOptions(
  queryKey: QueryKey,
  fetchPage: (after: number | undefined) => ResultAsync<CommentsPage, CommentsFailure>
) {
  return infiniteQueryOptions<
    CommentsPage,
    CommentsFailure,
    CommentsData,
    QueryKey,
    number | undefined
  >({
    queryKey,
    queryFn: ({ pageParam }) => unwrapOrThrow(withFreshAccessToken(() => fetchPage(pageParam))),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextAfter ?? undefined,
  });
}
