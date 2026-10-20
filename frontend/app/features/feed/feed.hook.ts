import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import type { Book, BookArea, FeedPeriod, Post } from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { useAuth } from '~/features/auth/auth-provider';
import { includesTagName, normalizeTagName } from '~/features/catalog/tag-names';
import { setPostLiked } from '~/features/post/post.data';
import { useChosenFilters } from './chosen-filters.hook';
import {
  hasFilters,
  readFeedAddress,
  toSearchParams,
  type FeedAddress,
  type FeedTab,
} from './feed-address';
import {
  feedErrorMessage,
  feedKey,
  followingFeedOptions,
  setLikeInPages,
  trendingFeedOptions,
  type FeedFailure,
} from './feed.queries';

/** A post of the feed, as it shows: a repost shows the post it reposts, under its reposter. */
export type FeedItem = { post: Post; repostedBy: Post['author'] | undefined };

export type FeedPosts =
  | { status: 'loading' }
  | { status: 'loaded'; items: FeedItem[]; hasMore: boolean; isLoadingMore: boolean }
  | { status: 'failed'; message: string };

type LikeChange = { postId: number; isLiked: boolean };

/** The feed at /feed: the tab and the filters of its address, and its posts, a page at a time. */
export function useFeed() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const viewerId = user?.id;
  const address = readFeedAddress(searchParams);
  const chosen = useChosenFilters(address, viewerId !== undefined);
  const filters = chosen.params ?? {};
  const canList = viewerId !== undefined && chosen.params !== undefined && !chosen.hasUnknownTag;
  const following = useInfiniteQuery({
    ...followingFeedOptions(viewerId, filters),
    enabled: canList && address.tab === 'following',
  });
  const trending = useInfiniteQuery({
    ...trendingFeedOptions(viewerId, filters),
    enabled: canList && address.tab === 'trending',
  });
  const shown = address.tab === 'following' ? following : trending;
  const setLiked = useFeedLike(viewerId);

  return {
    address,
    bookTitle: chosen.bookTitle,
    isFiltered: hasFilters(address),
    posts: toFeedPosts(),
    loadMore,
    setLiked,
    chooseTab,
    search,
    addTag,
    removeTag,
    chooseBook,
    removeBook,
    chooseArea,
    choosePeriod,
    clearFilters,
  };

  function toFeedPosts(): FeedPosts {
    // No post has a tag that the catalog doesn't.
    if (chosen.hasUnknownTag) {
      return { status: 'loaded', items: [], hasMore: false, isLoadingMore: false };
    }
    if (shown.data) {
      const pages: { posts: Post[] }[] = shown.data.pages;
      return {
        status: 'loaded',
        items: toFeedItems(pages.flatMap((page) => page.posts)),
        hasMore: shown.hasNextPage,
        isLoadingMore: shown.isFetchingNextPage,
      };
    }
    if (shown.error) {
      return { status: 'failed', message: feedErrorMessage(shown.error, 'see the feed') };
    }
    return { status: 'loading' };
  }

  function loadMore() {
    if (shown.hasNextPage && !shown.isFetchingNextPage) void shown.fetchNextPage();
  }

  function show(changes: Partial<FeedAddress>) {
    setSearchParams(toSearchParams({ ...address, ...changes }));
  }

  function chooseTab(tab: FeedTab) {
    show({ tab });
  }

  function search(query: string) {
    show({ query: query.trim() });
  }

  function addTag(name: string) {
    if (!includesTagName(address.tagNames, name)) show({ tagNames: [...address.tagNames, name] });
  }

  function removeTag(name: string) {
    const normalized = normalizeTagName(name);
    const tagNames = address.tagNames.filter((tagName) => normalizeTagName(tagName) !== normalized);
    show({ tagNames });
  }

  function chooseBook(book: Book) {
    show({ bookKey: book.openLibraryKey });
  }

  function removeBook() {
    show({ bookKey: undefined });
  }

  function chooseArea(area: BookArea | undefined) {
    show({ area });
  }

  function choosePeriod(period: FeedPeriod | undefined) {
    show({ period });
  }

  function clearFilters() {
    show({ query: '', tagNames: [], bookKey: undefined, area: undefined, period: undefined });
  }
}

/** Likes a post of the feed: the like shows at once, and goes back when the API refuses it. */
function useFeedLike(viewerId: number | undefined) {
  const queryClient = useQueryClient();
  const likeMutation = useMutation<void, FeedFailure, LikeChange>({
    mutationFn: ({ postId, isLiked }) =>
      unwrapOrThrow(withFreshAccessToken(() => setPostLiked(postId, isLiked))),
    // A second click waits for the first, so that the API ends up as the last click left it.
    scope: { id: 'feed-like' },
    onMutate: ({ postId, isLiked }) => showLike(postId, isLiked),
    onError: (error, { postId, isLiked }) => {
      showLike(postId, !isLiked);
      notify.error(feedErrorMessage(error, 'like the post'));
    },
  });

  return setLiked;

  function setLiked(postId: number, isLiked: boolean) {
    likeMutation.mutate({ postId, isLiked });
  }

  function showLike(postId: number, isLiked: boolean) {
    queryClient.setQueriesData<InfiniteData<{ posts: Post[] }, unknown>>(
      { queryKey: feedKey(viewerId) },
      (data) => data && setLikeInPages(data, postId, isLiked)
    );
  }
}

/**
 * The posts as they show, each once: a repost shows its original, unless it's gone, and a post
 * that shows again, e.g. reposted by two users, keeps its first place.
 */
function toFeedItems(posts: Post[]): FeedItem[] {
  const shownIds = new Set<number>();
  const items: FeedItem[] = [];
  for (const post of posts) {
    const item: FeedItem = post.repostOf
      ? { post: post.repostOf, repostedBy: post.author }
      : { post, repostedBy: undefined };
    if (shownIds.has(item.post.id)) continue;

    shownIds.add(item.post.id);
    items.push(item);
  }
  return items;
}
