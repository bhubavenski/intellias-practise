import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Book, Post } from '~/api/generated';
import { notify } from '~/components/notify';
import { findBooks, findTags } from '~/features/catalog/catalog.data';
import { saveDraft } from '~/features/post-editor/post-draft.storage';
import { fetchPost, saveEditedPost } from '~/features/post/post.data';
import { makePost } from '~/features/post/tests/make-post';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut, SIGNED_IN_USER } from '~/tests/session';
import EditPostPage from '../posts.$id_.edit';

vi.mock('~/features/auth/auth.data');
vi.mock('~/components/notify');
vi.mock('~/features/catalog/catalog.data');
vi.mock('~/features/post/post.data');

const cleanCode: Book = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverUrl: null,
  area: 'architecture',
};

const ownPost: Post = {
  ...makePost(101, 'Finished Clean Code'),
  author: { id: SIGNED_IN_USER.id, name: SIGNED_IN_USER.name, avatar: null },
  summary: 'On names',
  body: 'The chapter on names changed how I review code.',
  tags: [{ id: 3, name: 'Software engineering' }],
  book: cleanCode,
  visibility: 'followers',
};

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchPost).mockReturnValue(okAsync(ownPost));
  vi.mocked(saveEditedPost).mockReturnValue(okAsync(ownPost));
  vi.mocked(findTags).mockReturnValue(okAsync([]));
  vi.mocked(findBooks).mockReturnValue(okAsync([]));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  localStorage.clear();
});

function CurrentAddress() {
  const { pathname, search } = useLocation();
  const address = `${pathname}${search}`;

  return <p>At {address}</p>;
}

function renderEditPostPage(id: string | number = 101) {
  return renderWithSession(
    <Routes>
      <Route path="/posts/:id/edit" element={<EditPostPage />} />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    `/posts/${id}/edit`
  );
}

async function findTitleField() {
  return screen.findByRole('textbox', { name: 'Title' });
}

describe('EditPostPage', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderEditPostPage();

    await screen.findByText('At /register?tab=login&redirectTo=%2Fposts%2F101%2Fedit');
  });

  test("opens the editor with the post's title, summary, body, tags, book and visibility", async () => {
    renderEditPostPage();

    expect(await findTitleField()).toHaveProperty('value', 'Finished Clean Code');
    expect(screen.getByRole('textbox', { name: 'Summary' })).toHaveProperty('value', 'On names');
    await screen.findByText('The chapter on names changed how I review code.');
    within(screen.getByRole('list', { name: 'Tags:' })).getByText('Software engineering');
    screen.getByText('Clean Code');
    expect(screen.getByRole('button', { name: 'Who sees it' }).textContent).toBe('Followers');
    expect(fetchPost).toHaveBeenCalledExactlyOnceWith(101);
  });

  test("saves only the changed title, and goes to the post's page", async () => {
    const cover = { id: '3f1c2a9e-6b7d-4e8f-9a0b-1c2d3e4f5a6b', width: 1200, height: 800 };
    vi.mocked(fetchPost).mockReturnValue(okAsync({ ...ownPost, coverImage: cover }));
    renderEditPostPage();
    const title = await findTitleField();

    await userEvent.clear(title);
    await userEvent.type(title, 'Halfway through Clean Code');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByText('At /posts/101');
    expect(saveEditedPost).toHaveBeenCalledExactlyOnceWith(101, {
      title: 'Halfway through Clean Code',
    });
    expect(localStorage.getItem(`post-draft:${SIGNED_IN_USER.id}:101`)).toBeNull();
  });

  test('saves a removed book as null', async () => {
    renderEditPostPage();
    await findTitleField();

    await userEvent.click(screen.getByRole('button', { name: 'Remove Clean Code' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByText('At /posts/101');
    expect(saveEditedPost).toHaveBeenCalledExactlyOnceWith(101, { bookKey: null });
  });

  test("restores the changes kept from the last visit, and Discard changes goes back to the saved post", async () => {
    saveDraft(
      { userId: SIGNED_IN_USER.id, postId: 101 },
      {
        title: 'Halfway through Clean Code',
        summary: 'On names',
        body: 'The chapter on names changed how I review code.',
        tags: ['Software engineering'],
        book: cleanCode,
        visibility: 'followers',
        cover: { type: 'image', imageId: ownPost.coverImage!.id },
      }
    );
    renderEditPostPage();
    const title = await findTitleField();
    expect(title).toHaveProperty('value', 'Halfway through Clean Code');

    await userEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));

    expect(title).toHaveProperty('value', 'Finished Clean Code');
  });

  test('shows the cover kept with the changes, and saves the post with it', async () => {
    const keptCoverId = '9d2e7c41-5a3b-4f6e-8c1d-2b3a4c5d6e7f';
    saveDraft(
      { userId: SIGNED_IN_USER.id, postId: 101 },
      {
        title: 'Finished Clean Code',
        summary: 'On names',
        body: 'The chapter on names changed how I review code.',
        tags: ['Software engineering'],
        book: cleanCode,
        visibility: 'followers',
        cover: { type: 'image', imageId: keptCoverId },
      }
    );
    renderEditPostPage();
    const cover = await screen.findByRole('img', { name: 'The cover' });
    expect(cover.getAttribute('src')).toBe(`http://localhost:3000/images/${keptCoverId}`);

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByText('At /posts/101');
    expect(saveEditedPost).toHaveBeenCalledWith(
      101,
      expect.objectContaining({ coverImageId: keptCoverId })
    );
  });

  test('notifies when the post is gone before the changes are saved', async () => {
    vi.mocked(saveEditedPost).mockReturnValue(
      errAsync({ code: 'POST_NOT_FOUND', message: 'Post not found' })
    );
    renderEditPostPage();
    await findTitleField();

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(notify.error).toHaveBeenCalledWith("This post is gone, so the changes can't be saved.");
  });

  test.each<{ what: string; post: Post }>([
    { what: "another user's post", post: makePost(101, 'Finished Clean Code') },
    {
      what: "the user's own repost",
      post: { ...ownPost, title: null, isRepost: true, repostOf: makePost(90, 'Read this') },
    },
  ])("says that $what can't be edited, without the editor", async ({ post }) => {
    vi.mocked(fetchPost).mockReturnValue(okAsync(post));

    renderEditPostPage();

    await screen.findByText("This post doesn't exist, or you can't edit it.");
    expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull();
  });

  test("says that a post the user can't see can't be edited", async () => {
    vi.mocked(fetchPost).mockReturnValue(
      errAsync({ code: 'POST_NOT_FOUND', message: 'Post not found' })
    );

    renderEditPostPage();

    await screen.findByText("This post doesn't exist, or you can't edit it.");
  });
});
