import { FireIcon, MagnifyingGlassIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { EmptyState } from '~/components/ui/empty-state';
import { ErrorAlert } from '~/components/ui/error-alert';
import { LoadMore } from '~/components/ui/load-more';
import { Spinner } from '~/components/ui/spinner';
import { tabId, tabPanelId, Tabs, type TabItem } from '~/components/ui/tabs';
import { FEED_TABS, type FeedTab } from './feed-address';
import { FeedFilters } from './feed-filters';
import { FeedPostCard } from './feed-post-card';
import type { useFeed } from './feed.hook';

const TABS: TabItem<FeedTab>[] = Object.entries(FEED_TABS).map(([id, label]) => ({
  id: id as FeedTab,
  label,
}));

type FeedPageProps = { feed: ReturnType<typeof useFeed> };

/** The posts of the users the reader follows, or of everyone by attention, and their filters. */
export function FeedPage({ feed }: FeedPageProps) {
  const { address, posts } = feed;
  const { tab } = address;
  const isEmpty = posts.status === 'loaded' && posts.items.length === 0;
  const showsNoMatch = isEmpty && feed.isFiltered;
  const showsNoFollows = isEmpty && !feed.isFiltered && tab === 'following';
  const showsNothingTrending = isEmpty && !feed.isFiltered && tab === 'trending';
  const showsMore = posts.status === 'loaded' && posts.hasMore;
  const isLoadingMore = posts.status === 'loaded' && posts.isLoadingMore;

  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
      <h1 className="sr-only">Feed</h1>
      <Tabs
        label="Feed"
        variant="underline"
        items={TABS}
        value={tab}
        onChange={feed.chooseTab}
        className="gap-4"
      />
      <div role="tabpanel" id={tabPanelId(tab)} aria-labelledby={tabId(tab)}>
        <div className="mt-8">
          <FeedFilters
            address={address}
            bookTitle={feed.bookTitle}
            onSearch={feed.search}
            onAddTag={feed.addTag}
            onRemoveTag={feed.removeTag}
            onChooseBook={feed.chooseBook}
            onRemoveBook={feed.removeBook}
            onChooseArea={feed.chooseArea}
            onChoosePeriod={feed.choosePeriod}
          />
        </div>
        {posts.status === 'loading' && (
          <Spinner className="mt-10 text-neutral-500">Loading the posts…</Spinner>
        )}
        {posts.status === 'failed' && <ErrorAlert className="mt-10">{posts.message}</ErrorAlert>}
        {showsNoMatch && (
          <div className="mt-10">
            <EmptyState icon={<MagnifyingGlassIcon />} title="No posts match">
              Try fewer filters, or another search.{' '}
              <button
                type="button"
                onClick={feed.clearFilters}
                className="cursor-pointer font-medium text-neutral-900 underline underline-offset-4"
              >
                Clear the filters
              </button>
            </EmptyState>
          </div>
        )}
        {showsNoFollows && (
          <div className="mt-10">
            <EmptyState icon={<UserGroupIcon />} title="Your feed is empty">
              Follow readers to see their posts here, or find some in{' '}
              <button
                type="button"
                onClick={showTrending}
                className="cursor-pointer font-medium text-neutral-900 underline underline-offset-4"
              >
                Trending
              </button>
              .
            </EmptyState>
          </div>
        )}
        {showsNothingTrending && (
          <div className="mt-10">
            <EmptyState icon={<FireIcon />} title="Nothing is trending yet">
              The posts that readers like, discuss and repost show here.
            </EmptyState>
          </div>
        )}
        {posts.status === 'loaded' && (
          <ul className="mt-4">
            {posts.items.map((item) => (
              <li key={item.post.id}>
                <FeedPostCard item={item} onSetLiked={feed.setLiked} />
              </li>
            ))}
          </ul>
        )}
        {showsMore && (
          <LoadMore
            label="Show more posts"
            loadingLabel="Loading more posts…"
            isLoading={isLoadingMore}
            onLoadMore={feed.loadMore}
          />
        )}
      </div>
    </div>
  );

  function showTrending() {
    feed.chooseTab('trending');
  }
}
