import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Visibility } from '~/api/generated';
import { notify } from '~/components/notify';
import { fetchComments } from '~/features/post/comment.data';
import { fetchPost, repostPost, setPostLiked } from '~/features/post/post.data';
import { makePost } from '~/features/post/tests/make-post';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSessionLoading, fakeSignedIn, fakeSignedOut } from '~/tests/session';
import PostPage from '../posts.$id';

vi.mock('~/features/auth/auth.data');
vi.mock('~/components/notify');
vi.mock('~/features/post/comment.data');
vi.mock('~/features/post/post.data');

const post = makePost(101, 'Finished Clean Code');

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchPost).mockReturnValue(okAsync(post));
  vi.mocked(fetchComments).mockReturnValue(okAsync({ comments: [], nextAfter: null }));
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

function renderPostPage(id: string | number) {
  renderWithSession(
    <Routes>
      <Route path="/posts/:id" element={<PostPage />} />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    `/posts/${id}`
  );
}

describe('PostPage', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderPostPage(101);

    await screen.findByText('At /register?tab=login&redirectTo=%2Fposts%2F101');
  });

  test('waits for the session before loading the post', () => {
    fakeSessionLoading();

    renderPostPage(101);

    expect(fetchPost).not.toHaveBeenCalled();
  });

  test.each<{ visibility: Visibility; label: string }>([
    { visibility: 'followers', label: 'Followers' },
    { visibility: 'private', label: 'Only me' },
  ])('shows $label next to the date of a post for $visibility', async ({ visibility, label }) => {
    vi.mocked(fetchPost).mockReturnValue(okAsync({ ...post, visibility }));

    renderPostPage(101);

    const date = await screen.findByText('Jun 07, 2022');
    within(date.parentElement!).getByText(label);
  });

  test('shows nothing about who sees a public post', async () => {
    renderPostPage(101);

    const date = await screen.findByText('Jun 07, 2022');
    expect(date.parentElement?.textContent).toBe('Jun 07, 2022');
  });

  test("shows the post's title, date, summary, cover and body", async () => {
    renderPostPage(101);

    await screen.findByRole('heading', { level: 1, name: 'Finished Clean Code' });
    const article = screen.getByRole('article');
    within(article).getByText('Jun 07, 2022');
    within(article).getByText(post.summary!);
    within(article).getByText(post.body);
    const cover = article.querySelector('img[src$="/images/3f1c2a9e-6b7d-4e8f-9a0b-1c2d3e4f5a6b"]');
    expect(cover?.getAttribute('src')).toBe(
      'http://localhost:3000/images/3f1c2a9e-6b7d-4e8f-9a0b-1c2d3e4f5a6b'
    );
    expect(fetchPost).toHaveBeenCalledExactlyOnceWith(101);
  });

  test("shows the body's Markdown, with its headings a level under the post's title", async () => {
    const body = '# Names\n\nThey take **time**.\n\n- Say why\n- Say what\n\n<script>alert(1)</script>';
    vi.mocked(fetchPost).mockReturnValue(okAsync({ ...post, body }));

    renderPostPage(101);

    await screen.findByRole('heading', { level: 2, name: 'Names' });
    const article = screen.getByRole('article');
    expect(within(article).getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(within(article).getByText('time').tagName).toBe('STRONG');
    expect(within(article).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Say why',
      'Say what',
    ]);
    expect(article.querySelector('script')).toBeNull();
  });

  test("links the author's name to their profile", async () => {
    renderPostPage(101);

    const author = await screen.findByRole('link', { name: 'maria' });

    expect(author.getAttribute('href')).toBe('/users/8');
  });

  test('likes the post, and shows the like with one more in the count', async () => {
    vi.mocked(setPostLiked).mockReturnValue(okAsync(undefined));
    renderPostPage(101);

    await userEvent.click(await screen.findByRole('button', { name: 'Like', pressed: false }));

    const liked = screen.getByRole('button', { name: 'Like', pressed: true });
    expect(liked.textContent).toBe('1');
    expect(setPostLiked).toHaveBeenCalledExactlyOnceWith(101, true);
  });

  test('takes back the like of a post you like', async () => {
    vi.mocked(fetchPost).mockReturnValue(okAsync({ ...post, likedByMe: true, likeCount: 3 }));
    vi.mocked(setPostLiked).mockReturnValue(okAsync(undefined));
    renderPostPage(101);

    await userEvent.click(await screen.findByRole('button', { name: 'Like', pressed: true }));

    const unliked = screen.getByRole('button', { name: 'Like', pressed: false });
    expect(unliked.textContent).toBe('2');
    expect(setPostLiked).toHaveBeenCalledExactlyOnceWith(101, false);
  });

  test('reposts the post, and turns the button into a disabled Reposted', async () => {
    vi.mocked(repostPost).mockReturnValue(okAsync(makePost(102, 'Finished Clean Code')));
    renderPostPage(101);

    await userEvent.click(await screen.findByRole('button', { name: 'Repost' }));

    const reposted = await screen.findByRole('button', { name: 'Reposted' });
    expect(reposted).toHaveProperty('disabled', true);
    expect(repostPost).toHaveBeenCalledExactlyOnceWith(101);
  });

  test('notifies why a repost failed for NOT_REPOSTABLE', async () => {
    vi.mocked(repostPost).mockReturnValue(
      errAsync({ code: 'NOT_REPOSTABLE', message: 'Post is not repostable' })
    );
    renderPostPage(101);

    await userEvent.click(await screen.findByRole('button', { name: 'Repost' }));

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledExactlyOnceWith("This post can't be reposted.")
    );
    expect(screen.getByRole('button', { name: 'Repost' })).toHaveProperty('disabled', false);
  });

  test("shows that the post doesn't exist for POST_NOT_FOUND", async () => {
    vi.mocked(fetchPost).mockReturnValue(
      errAsync({ code: 'POST_NOT_FOUND', message: 'Post not found' })
    );

    renderPostPage(999);

    await screen.findByText("This post doesn't exist, or you can't see it.");
  });

  test.each(['clean-code', '1.5', '0'])(
    "shows that the post doesn't exist for the id %s, without loading a post",
    async (id) => {
      renderPostPage(id);

      await screen.findByText("This post doesn't exist, or you can't see it.");
      expect(fetchPost).not.toHaveBeenCalled();
    }
  );
});
