import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { BookDetails, Post } from '~/api/generated';
import { notify } from '~/components/notify';
import { fetchBook } from '~/features/book/book.data';
import { NO_RATINGS } from '~/features/book/tests/no-ratings';
import { findTags } from '~/features/catalog/catalog.data';
import { fetchFollowingFeed, fetchTrendingFeed } from '~/features/feed/feed.data';
import { setPostLiked } from '~/features/post/post.data';
import { makePost } from '~/features/post/tests/make-post';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut } from '~/tests/session';
import FeedRoute from '../feed';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/feed/feed.data');
vi.mock('~/features/catalog/catalog.data');
vi.mock('~/features/book/book.data');
vi.mock('~/features/post/post.data');
vi.mock('~/components/notify');

const cleanCode: BookDetails = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverUrl: null,
  area: 'architecture',
  tags: [],
  ratingSummary: NO_RATINGS,
  myReview: null,
};

const mariasPost: Post = {
  ...makePost(101, 'Finished Clean Code'),
  book: cleanCode,
  likeCount: 2,
  commentCount: 3,
  repostCount: 1,
};

const petar = { id: 9, name: 'petar', avatar: null };

const petarsRepost: Post = {
  ...makePost(120, 'Finished Clean Code'),
  author: petar,
  title: null,
  isRepost: true,
  repostOf: mariasPost,
};

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchFollowingFeed).mockReturnValue(
    okAsync({ posts: [mariasPost], nextBefore: null })
  );
  vi.mocked(fetchTrendingFeed).mockReturnValue(
    okAsync({ posts: [mariasPost], rankedAt: '2026-10-20T09:30:00.000Z', nextOffset: null })
  );
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function CurrentAddress() {
  const { pathname, search } = useLocation();
  const address = `${pathname}${search}`;

  return <p>At {address}</p>;
}

function renderFeedPage(url = '/feed') {
  renderWithSession(
    <Routes>
      <Route
        path="/feed"
        element={
          <>
            <FeedRoute />
            <CurrentAddress />
          </>
        }
      />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    url
  );
}

async function findPostCard(title: string) {
  const link = await screen.findByRole('link', { name: title });
  const card = link.closest('article');
  if (card === null) throw new Error(`The post "${title}" is not in a card`);
  return card;
}

describe('FeedRoute', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderFeedPage('/feed?tab=trending');

    await screen.findByText('At /register?tab=login&redirectTo=%2Ffeed%3Ftab%3Dtrending');
  });

  describe('For you', () => {
    test('lists the posts of the users followed, with their author, book and numbers', async () => {
      renderFeedPage();

      const card = await findPostCard('Finished Clean Code');
      const title = within(card).getByRole('link', { name: 'Finished Clean Code' });
      expect(title.getAttribute('href')).toBe('/posts/101');
      const author = within(card).getByRole('link', { name: 'maria' });
      expect(author.getAttribute('href')).toBe('/users/8');
      const book = within(card).getByRole('link', { name: 'Clean Code' });
      expect(book.getAttribute('href')).toBe('/books/OL17618370W');
      within(card).getByText('The chapter on names changed how I review code.');
      within(card).getByText('Jun 7, 2022');
      within(card).getByText((_, element) => element?.textContent === '3 comments');
      within(card).getByText((_, element) => element?.textContent === '1 reposts');
      expect(fetchFollowingFeed).toHaveBeenCalledExactlyOnceWith({ before: undefined });
    });

    test("marks a post for its author's followers with Followers next to its date", async () => {
      vi.mocked(fetchFollowingFeed).mockReturnValue(
        okAsync({ posts: [{ ...mariasPost, visibility: 'followers' }], nextBefore: null })
      );

      renderFeedPage();

      const card = await findPostCard('Finished Clean Code');
      const date = within(card).getByText('Jun 7, 2022');
      within(date.parentElement!).getByText('Followers');
    });

    test('shows a repost as the post it reposts, under its reposter, and a post reposted again once', async () => {
      vi.mocked(fetchFollowingFeed).mockReturnValue(
        okAsync({ posts: [petarsRepost, mariasPost], nextBefore: null })
      );

      renderFeedPage();

      const card = await findPostCard('Finished Clean Code');
      const reposter = within(card).getByRole('link', { name: 'petar' });
      expect(reposter.closest('p')?.textContent).toBe('petar reposted');
      expect(reposter.getAttribute('href')).toBe('/users/9');
      within(card).getByRole('link', { name: 'maria' });
      expect(screen.getAllByRole('article')).toHaveLength(1);
    });

    test('loads the posts older than the last one with Show more posts', async () => {
      vi.mocked(fetchFollowingFeed)
        .mockReturnValueOnce(okAsync({ posts: [mariasPost], nextBefore: 101 }))
        .mockReturnValueOnce(
          okAsync({ posts: [makePost(90, 'Refactoring, again')], nextBefore: null })
        );
      renderFeedPage();

      await userEvent.click(await screen.findByRole('button', { name: 'Show more posts' }));

      await screen.findByRole('link', { name: 'Refactoring, again' });
      expect(fetchFollowingFeed).toHaveBeenLastCalledWith({ before: 101 });
      expect(screen.queryByRole('button', { name: 'Show more posts' })).toBeNull();
    });

    test('points a reader who follows nobody to Trending', async () => {
      vi.mocked(fetchFollowingFeed).mockReturnValue(okAsync({ posts: [], nextBefore: null }));
      renderFeedPage();

      await screen.findByText('Your feed is empty');
      await userEvent.click(screen.getByRole('button', { name: 'Trending' }));

      await screen.findByText('At /feed?tab=trending');
    });

    test('shows an error when the feed fails to load', async () => {
      vi.mocked(fetchFollowingFeed).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));

      renderFeedPage();

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe("Can't reach the server. Check your connection.");
    });
  });

  describe('Trending', () => {
    test('lists the posts that draw the most attention from the Trending tab', async () => {
      renderFeedPage();

      await userEvent.click(await screen.findByRole('tab', { name: 'Trending' }));

      await screen.findByText('At /feed?tab=trending');
      await findPostCard('Finished Clean Code');
      expect(fetchTrendingFeed).toHaveBeenCalledExactlyOnceWith({});
      expect(screen.getByRole('combobox', { name: 'Period' })).toHaveProperty('value', 'week');
    });

    test('asks for the next page with the offset and the rankedAt of the first', async () => {
      vi.mocked(fetchTrendingFeed)
        .mockReturnValueOnce(
          okAsync({ posts: [mariasPost], rankedAt: '2026-10-20T09:30:00.000Z', nextOffset: 20 })
        )
        .mockReturnValueOnce(
          okAsync({
            posts: [makePost(90, 'Refactoring, again')],
            rankedAt: '2026-10-20T09:30:00.000Z',
            nextOffset: null,
          })
        );
      renderFeedPage('/feed?tab=trending');

      await userEvent.click(await screen.findByRole('button', { name: 'Show more posts' }));

      await screen.findByRole('link', { name: 'Refactoring, again' });
      expect(fetchTrendingFeed).toHaveBeenLastCalledWith({
        offset: 20,
        rankedAt: '2026-10-20T09:30:00.000Z',
      });
    });
  });

  describe('filters', () => {
    test('searches the text of the posts, and keeps the query in the address', async () => {
      renderFeedPage();

      const search = await screen.findByRole('searchbox', { name: 'Search posts' });
      await userEvent.type(search, ' clean code {Enter}');

      await screen.findByText('At /feed?query=clean+code');
      expect(fetchFollowingFeed).toHaveBeenLastCalledWith({
        query: 'clean code',
        before: undefined,
      });
    });

    test("filters by the address's tags, by the id of the tag of each name", async () => {
      vi.mocked(findTags).mockReturnValue(
        okAsync([
          { id: 6, name: 'Testing tools' },
          { id: 5, name: 'Testing' },
        ])
      );

      renderFeedPage('/feed?tag=testing');

      await findPostCard('Finished Clean Code');
      expect(findTags).toHaveBeenCalledWith('testing');
      expect(fetchFollowingFeed).toHaveBeenCalledExactlyOnceWith({ tagId: [5], before: undefined });
    });

    test('shows that no post matches a tag the catalog does not have, without listing', async () => {
      vi.mocked(findTags).mockReturnValue(okAsync([{ id: 6, name: 'Testing tools' }]));

      renderFeedPage('/feed?tag=testing');

      await screen.findByText('No posts match');
      expect(fetchFollowingFeed).not.toHaveBeenCalled();
    });

    test("names the address's book by its title, and removes it", async () => {
      vi.mocked(fetchBook).mockReturnValue(okAsync(cleanCode));
      renderFeedPage('/feed?book=OL17618370W&area=architecture');

      const removeBook = await screen.findByRole('button', { name: 'Remove the book Clean Code' });
      await userEvent.click(removeBook);

      await screen.findByText('At /feed?area=architecture');
      expect(fetchFollowingFeed).toHaveBeenCalledWith({
        bookKey: 'OL17618370W',
        area: ['architecture'],
        before: undefined,
      });
    });

    test('keeps a chosen period in the address, and leaves out the default of the tab', async () => {
      renderFeedPage('/feed?tab=trending');

      const period = await screen.findByRole('combobox', { name: 'Period' });
      await userEvent.selectOptions(period, 'Past month');
      await screen.findByText('At /feed?tab=trending&period=month');
      await userEvent.selectOptions(period, 'Past week');

      await screen.findByText('At /feed?tab=trending');
      expect(fetchTrendingFeed).toHaveBeenCalledWith({ period: 'month' });
    });

    test('clears the filters from the empty list', async () => {
      vi.mocked(fetchFollowingFeed).mockReturnValue(okAsync({ posts: [], nextBefore: null }));
      renderFeedPage('/feed?query=kotlin&area=mobile');

      await userEvent.click(await screen.findByRole('button', { name: 'Clear the filters' }));

      await screen.findByText('At /feed');
    });
  });

  describe('likes', () => {
    test('likes a post at once, and tells the API', async () => {
      vi.mocked(setPostLiked).mockReturnValue(okAsync(undefined));
      renderFeedPage();
      const card = await findPostCard('Finished Clean Code');

      await userEvent.click(within(card).getByRole('button', { name: 'Like' }));

      const like = within(card).getByRole('button', { name: 'Like' });
      expect(like.getAttribute('aria-pressed')).toBe('true');
      expect(like.textContent).toBe('3');
      expect(setPostLiked).toHaveBeenCalledExactlyOnceWith(101, true);
    });

    test('takes the like back, with an error, when the API refuses it', async () => {
      vi.mocked(setPostLiked).mockReturnValue(
        errAsync({ code: 'POST_NOT_FOUND', message: 'Post not found' })
      );
      renderFeedPage();
      const card = await findPostCard('Finished Clean Code');

      await userEvent.click(within(card).getByRole('button', { name: 'Like' }));

      await waitFor(() => expect(notify.error).toHaveBeenCalledWith('This post is gone.'));
      const like = within(card).getByRole('button', { name: 'Like' });
      expect(like.getAttribute('aria-pressed')).toBe('false');
      expect(like.textContent).toBe('2');
    });
  });
});
