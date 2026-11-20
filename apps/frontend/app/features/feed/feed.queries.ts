import { infiniteQueryOptions, type InfiniteData } from '@tanstack/react-query';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  LikePostError,
  ListFollowingFeedError,
  ListFollowingFeedResponse,
  ListTrendingFeedError,
  ListTrendingFeedResponse,
  Post,
  RefreshError,
  UnlikePostError,
} from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { withFreshAccessToken } from '~/features/auth/access-token';
import {
  fetchFollowingFeed,
  fetchTrendingFeed,
  type FollowingFeedParams,
  type TrendingFeedParams,
} from './feed.data';

/** Every way that reading a feed or liking one of its posts can fail. */
export type FeedFailure =
  | ListFollowingFeedError
  | ListTrendingFeedError
  | LikePostError
  | UnlikePostError
  | RefreshError
  | CallError;

/** The filters that both feeds take, without their pages. */
export type FeedFilterParams = Omit<FollowingFeedParams, 'before' | 'limit'>;

/** Where the next page of the trending feed starts, with the time its places are counted up to. */
type TrendingPageStart = Required<Pick<TrendingFeedParams, 'offset' | 'rankedAt'>>;

type FeedPage = { posts: Post[] };

/*
 * The cached posts are the viewer's, with their likes, so the viewer is in every key: a signed-in
 * user never gets the cache of the one before.
 */

export function feedKey(viewerId: number | undefined) {
  return ['feed', viewerId] as const;
}

export function followingFeedOptions(viewerId: number | undefined, filters: FeedFilterParams) {
  return infiniteQueryOptions<
    ListFollowingFeedResponse,
    FeedFailure,
    InfiniteData<ListFollowingFeedResponse, number | undefined>,
    readonly unknown[],
    number | undefined
  >({
    queryKey: [...feedKey(viewerId), 'following', filters],
    queryFn: ({ pageParam }) =>
      unwrapOrThrow(
        withFreshAccessToken(() => fetchFollowingFeed({ ...filters, before: pageParam }))
      ),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextBefore ?? undefined,
  });
}

export function trendingFeedOptions(viewerId: number | undefined, filters: FeedFilterParams) {
  return infiniteQueryOptions<
    ListTrendingFeedResponse,
    FeedFailure,
    InfiniteData<ListTrendingFeedResponse, TrendingPageStart | undefined>,
    readonly unknown[],
    TrendingPageStart | undefined
  >({
    queryKey: [...feedKey(viewerId), 'trending', filters],
    queryFn: ({ pageParam }) =>
      unwrapOrThrow(withFreshAccessToken(() => fetchTrendingFeed({ ...filters, ...pageParam }))),
    initialPageParam: undefined,
    getNextPageParam: ({ nextOffset, rankedAt }) =>
      nextOffset === null ? undefined : { offset: nextOffset, rankedAt },
  });
}

/**
 * The pages with the like of the post set, wherever it shows: on its own, or inside a repost. A
 * post whose like is already so stays as it is.
 */
export function setLikeInPages<P extends FeedPage, Start>(
  data: InfiniteData<P, Start>,
  postId: number,
  isLiked: boolean
): InfiniteData<P, Start> {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      posts: page.posts.map((post) => {
        const liked = setLike(post, postId, isLiked);
        const repostOf = post.repostOf && setLike(post.repostOf, postId, isLiked);
        return liked === post && repostOf === post.repostOf ? post : { ...liked, repostOf };
      }),
    })),
  };
}

function setLike(post: Post, postId: number, isLiked: boolean): Post {
  if (post.id !== postId || post.likedByMe === isLiked) return post;
  return { ...post, likedByMe: isLiked, likeCount: post.likeCount + (isLiked ? 1 : -1) };
}

export function feedErrorMessage(error: FeedFailure, action: string): string {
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
      return `Your session has ended. Log out and log in again to ${action}.`;
    case 'INVALID_QUERY':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}
