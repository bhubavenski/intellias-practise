import { act, renderHook, waitFor } from '@testing-library/react';
import { errAsync, ok, okAsync, ResultAsync, type Result } from 'neverthrow';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { CallError } from '~/api/errors';
import type { CreatePostError, GetPostError, Post } from '~/api/generated';
import { QueryProvider } from '~/api/query-provider';
import { notify } from '~/components/notify';
import { fetchPost, repostPost, setPostLiked } from '../post.data';
import { usePostPage } from '../post.hook';
import { makePost } from './make-post';

vi.mock('~/features/auth/auth.data');
vi.mock('../post.data');
vi.mock('~/components/notify');

afterEach(() => {
  vi.resetAllMocks();
});

function RouterWithQueries({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <QueryProvider>{children}</QueryProvider>
    </MemoryRouter>
  );
}

function renderUsePostPage(postId: number | undefined) {
  return renderHook(({ id }) => usePostPage(id), {
    initialProps: { id: postId },
    wrapper: RouterWithQueries,
  });
}

async function renderLoadedPostPage(postId: number) {
  vi.mocked(fetchPost).mockReturnValue(okAsync(makePost(postId, 'Finished Clean Code')));
  const rendered = renderUsePostPage(postId);
  await waitFor(() => expect(rendered.result.current.postState.status).toBe('loaded'));
  return rendered;
}

describe('usePostPage', () => {
  describe('loading the post', () => {
    test('waits for the post id, without loading', () => {
      const { result } = renderUsePostPage(undefined);

      expect(result.current.postState).toEqual({ status: 'loading' });
      expect(fetchPost).not.toHaveBeenCalled();
    });

    test('loads the post once the post id is known', async () => {
      const post = makePost(101, 'Finished Clean Code');
      vi.mocked(fetchPost).mockReturnValue(okAsync(post));
      const { result, rerender } = renderUsePostPage(undefined);

      rerender({ id: 101 });

      await waitFor(() => expect(result.current.postState).toEqual({ status: 'loaded', post }));
      expect(fetchPost).toHaveBeenCalledExactlyOnceWith(101);
    });

    test('is not found for POST_NOT_FOUND', async () => {
      vi.mocked(fetchPost).mockReturnValue(
        errAsync({ code: 'POST_NOT_FOUND', message: 'Post not found' })
      );

      const { result } = renderUsePostPage(101);

      await waitFor(() => expect(result.current.postState).toEqual({ status: 'not-found' }));
    });

    test('fails with the session message for an invalid access token', async () => {
      vi.mocked(fetchPost).mockReturnValue(
        errAsync({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' })
      );

      const { result } = renderUsePostPage(101);

      await waitFor(() =>
        expect(result.current.postState).toEqual({
          status: 'failed',
          message: 'Your session has ended. Log out and log in again to see the post.',
        })
      );
    });

    test('drops a post that arrives after the page moved on to another post', async () => {
      let finishFirstPost!: (result: Result<Post, GetPostError | CallError>) => void;
      const secondPost = makePost(102, 'Started Refactoring');
      vi.mocked(fetchPost)
        .mockReturnValueOnce(new ResultAsync(new Promise((resolve) => (finishFirstPost = resolve))))
        .mockReturnValueOnce(okAsync(secondPost));
      const { result, rerender } = renderUsePostPage(101);

      rerender({ id: 102 });
      await waitFor(() =>
        expect(result.current.postState).toEqual({ status: 'loaded', post: secondPost })
      );
      await act(async () => finishFirstPost(ok(makePost(101, 'Finished Clean Code'))));

      expect(result.current.postState).toEqual({ status: 'loaded', post: secondPost });
    });
  });

  describe('reposting', () => {
    test('is reposting until the API answers', async () => {
      let finishRepost!: (result: Result<Post, CreatePostError | CallError>) => void;
      vi.mocked(repostPost).mockReturnValue(
        new ResultAsync(new Promise((resolve) => (finishRepost = resolve)))
      );
      const { result } = await renderLoadedPostPage(101);

      act(() => result.current.repost());

      expect(result.current.repostState).toEqual({ status: 'reposting' });
      await act(async () => finishRepost(ok(makePost(102, 'Finished Clean Code'))));
      expect(result.current.repostState).toEqual({ status: 'reposted' });
      expect(repostPost).toHaveBeenCalledExactlyOnceWith(101, expect.any(String));
    });

    test('sends the same Idempotency-Key when the repost is tried again after it failed', async () => {
      vi.mocked(repostPost).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));
      const { result } = await renderLoadedPostPage(101);
      act(() => result.current.repost());
      await waitFor(() => expect(result.current.repostState).toEqual({ status: 'idle' }));

      act(() => result.current.repost());

      await waitFor(() => expect(repostPost).toHaveBeenCalledTimes(2));
      const [firstKey, secondKey] = vi.mocked(repostPost).mock.calls.map(([, key]) => key);
      expect(secondKey).toBe(firstKey);
    });

    test('notifies why it failed for NOT_REPOSTABLE, and can be tried again', async () => {
      vi.mocked(repostPost).mockReturnValue(
        errAsync({ code: 'NOT_REPOSTABLE', message: 'Post is not repostable' })
      );
      const { result } = await renderLoadedPostPage(101);

      act(() => result.current.repost());

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledExactlyOnceWith("This post can't be reposted.")
      );
      expect(result.current.repostState).toEqual({ status: 'idle' });
    });
  });

  describe('liking', () => {
    test('shows the like at once, before the API has answered', async () => {
      vi.mocked(setPostLiked).mockReturnValue(new ResultAsync(new Promise(() => {})));
      const { result } = await renderLoadedPostPage(101);

      act(() => result.current.setLiked(true));

      expect(result.current.postState).toMatchObject({
        status: 'loaded',
        post: { likedByMe: true, likeCount: 1 },
      });
      await waitFor(() => expect(setPostLiked).toHaveBeenCalledExactlyOnceWith(101, true));
    });

    test('takes the like back and notifies when the API answers POST_NOT_FOUND', async () => {
      vi.mocked(setPostLiked).mockReturnValue(
        errAsync({ code: 'POST_NOT_FOUND', message: 'Post not found' })
      );
      const { result } = await renderLoadedPostPage(101);

      act(() => result.current.setLiked(true));

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledExactlyOnceWith('This post is gone.')
      );
      expect(result.current.postState).toMatchObject({
        status: 'loaded',
        post: { likedByMe: false, likeCount: 0 },
      });
    });
  });
});
