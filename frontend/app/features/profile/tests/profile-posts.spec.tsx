import { cleanup, render, screen } from '@testing-library/react';
import { errAsync, okAsync } from 'neverthrow';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Post } from '~/api/generated';
import { fetchUserPosts } from '../profile-posts.data';
import { ProfilePosts } from '../profile-posts';

vi.mock('~/features/auth/auth.data');
vi.mock('../profile-posts.data');

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const cleanCode = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverUrl: null,
};

function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 101,
    author: { id: 7, name: 'ivan' },
    visibility: 'public',
    title: 'Finished Clean Code',
    summary: null,
    body: 'The chapter on names changed how I review code.',
    coverImage: null,
    book: null,
    tags: [],
    likeCount: 0,
    commentCount: 0,
    likedByMe: false,
    isRepost: false,
    repostOf: null,
    repostCount: 0,
    createdAt: '2026-10-19T10:00:00.000Z',
    updatedAt: '2026-10-19T10:00:00.000Z',
    ...overrides,
  };
}

describe('ProfilePosts', () => {
  test("shows each post's title, with a link to its book at Open Library", async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([makePost({ book: cleanCode }), makePost({ id: 102, title: 'Started Dune' })])
    );

    render(<ProfilePosts userId={7} />);

    await screen.findByRole('heading', { name: 'Finished Clean Code' });
    screen.getByRole('heading', { name: 'Started Dune' });
    const bookLink = screen.getByRole('link', { name: 'Clean Code' });
    expect(bookLink.getAttribute('href')).toBe('https://openlibrary.org/works/OL17618370W');
    expect(fetchUserPosts).toHaveBeenCalledExactlyOnceWith(7);
  });

  test('shows the summary under the title, and the body for a post without a summary', async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([
        makePost({ summary: 'On names' }),
        makePost({ id: 102, title: 'Started Dune', body: 'Slow at first.' }),
      ])
    );

    render(<ProfilePosts userId={7} />);

    await screen.findByText('On names');
    screen.getByText('Slow at first.');
    expect(screen.queryByText('The chapter on names changed how I review code.')).toBeNull();
  });

  test("shows the reposted post's title and book for a repost", async () => {
    const original = makePost({ id: 90, title: 'Read this', book: cleanCode });
    vi.mocked(fetchUserPosts).mockReturnValue(
      okAsync([makePost({ title: null, isRepost: true, repostOf: original })])
    );

    render(<ProfilePosts userId={7} />);

    await screen.findByRole('heading', { name: 'Read this' });
    screen.getByRole('link', { name: 'Clean Code' });
  });

  test('shows No posts yet for a user without posts', async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(okAsync([]));

    render(<ProfilePosts userId={7} />);

    await screen.findByText('No posts yet');
  });

  test('shows an alert when the API answers INTERNAL_ERROR', async () => {
    vi.mocked(fetchUserPosts).mockReturnValue(
      errAsync({ code: 'INTERNAL_ERROR', message: 'Internal error' })
    );

    render(<ProfilePosts userId={7} />);

    expect((await screen.findByRole('alert')).textContent).toContain('Something went wrong');
  });
});
