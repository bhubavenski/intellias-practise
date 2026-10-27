import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Book } from '~/api/generated';
import { notify } from '~/components/notify';
import { fetchBook } from '~/features/book/book.data';
import { NO_RATINGS } from '~/features/book/tests/no-ratings';
import { findBooks, findTags } from '~/features/catalog/catalog.data';
import { uploadImageFile } from '~/features/image/image.data';
import { saveDraft } from '~/features/post-editor/post-draft.storage';
import { publishPost } from '~/features/post/post.data';
import { makePost } from '~/features/post/tests/make-post';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut, SIGNED_IN_USER } from '~/tests/session';
import NewPostPage from '../posts.new';

vi.mock('~/features/auth/auth.data');
vi.mock('~/components/notify');
vi.mock('~/features/book/book.data');
vi.mock('~/features/catalog/catalog.data');
vi.mock('~/features/image/image.data');
vi.mock('~/features/post/post.data');

const cleanCode: Book = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverUrl: null,
  area: 'architecture',
};

const coverImage = { id: '3f1c2a9e-6b7d-4e8f-9a0b-1c2d3e4f5a6b', width: 1200, height: 800 };

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(publishPost).mockReturnValue(
    okAsync({ post: makePost(101, 'Finished Clean Code'), isReplayed: false })
  );
  vi.mocked(uploadImageFile).mockReturnValue(okAsync(coverImage));
  vi.mocked(findTags).mockReturnValue(okAsync([]));
  vi.mocked(findBooks).mockReturnValue(okAsync([cleanCode]));
  URL.createObjectURL = () => 'blob:cover';
  URL.revokeObjectURL = () => {};
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.restoreAllMocks();
  localStorage.clear();
});

function CurrentAddress() {
  const { pathname, search } = useLocation();
  const address = `${pathname}${search}`;

  return <p>At {address}</p>;
}

function renderNewPostPage(url = '/posts/new') {
  return renderWithSession(
    <Routes>
      <Route path="/posts/new" element={<NewPostPage />} />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    url
  );
}

function makeImageFile(type = 'image/png', size = 1024) {
  return new File([new Uint8Array(size)], 'cover.png', { type });
}

async function writeTitleAndBody(title: string, body: string) {
  await userEvent.type(await screen.findByRole('textbox', { name: 'Title' }), title);
  await userEvent.click(screen.getByRole('textbox', { name: 'Body' }));
  await userEvent.keyboard(body);
}

function publishButton() {
  return screen.getByRole('button', { name: 'Publish' });
}

describe('NewPostPage', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderNewPostPage();

    await screen.findByText('At /register?tab=login&redirectTo=%2Fposts%2Fnew');
  });

  describe('the draft', () => {
    test('restores what was written when the page opens again', async () => {
      const page = renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', '/h2{Enter}Names');
      page.unmount();

      renderNewPostPage();

      const title = await screen.findByRole('textbox', { name: 'Title' });
      expect(title).toHaveProperty('value', 'Finished Clean Code');
      await screen.findByRole('heading', { level: 2, name: 'Names' });
      screen.getByText('Draft saved');
    });

    test('restores the tags, the book and the visibility, without a cover', async () => {
      saveDraft({ userId: SIGNED_IN_USER.id }, {
        title: 'Finished Clean Code',
        summary: '',
        body: 'On names',
        tags: ['Software engineering'],
        book: cleanCode,
        visibility: 'followers',
      });

      renderNewPostPage();

      const tags = await screen.findByRole('list', { name: 'Tags:' });
      within(tags).getByText('Software engineering');
      screen.getByText('Clean Code');
      expect(screen.getByRole('button', { name: 'Who sees it' }).textContent).toBe('Followers');
      screen.getByRole('button', { name: 'Browse File' });
    });

    test("starts with the book of ?book=, which a book's page links with, and drops it from the address", async () => {
      vi.mocked(fetchBook).mockReturnValue(
        okAsync({ ...cleanCode, tags: [], ratingSummary: NO_RATINGS, myReview: null })
      );

      renderWithSession(
        <Routes>
          <Route
            path="/posts/new"
            element={
              <>
                <NewPostPage />
                <CurrentAddress />
              </>
            }
          />
        </Routes>,
        '/posts/new?book=OL17618370W'
      );

      await screen.findByRole('button', { name: 'Remove Clean Code' });
      await screen.findByText('At /posts/new');
      expect(fetchBook).toHaveBeenCalledExactlyOnceWith('OL17618370W');
    });

    test("notifies that the book of ?book= isn't in the catalog, and starts without a book", async () => {
      vi.mocked(fetchBook).mockReturnValue(
        errAsync({ code: 'BOOK_NOT_FOUND', message: 'Book not found' })
      );

      renderNewPostPage('/posts/new?book=OL893414W');

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledExactlyOnceWith("This book isn't in the catalog.")
      );
      expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull();
    });

    test('empties the page and forgets the draft on Discard', async () => {
      renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', 'On names');

      await userEvent.click(screen.getByRole('button', { name: 'Discard draft' }));
      await userEvent.click(screen.getByRole('button', { name: 'Discard' }));

      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveProperty('value', '');
      await waitFor(() => expect(screen.getByRole('textbox', { name: 'Body' }).textContent).toBe(''));
      expect(localStorage.getItem(`post-draft:${SIGNED_IN_USER.id}`)).toBeNull();
    });

    test('says when the browser refuses to keep the draft', async () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      });
      renderNewPostPage();

      await userEvent.type(await screen.findByRole('textbox', { name: 'Title' }), 'Clean');

      screen.getByText("This browser can't keep the draft");
    });
  });

  describe('publishing', () => {
    test('sends the post, forgets the draft and goes to the post page', async () => {
      renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', '/h2{Enter}Names');
      await userEvent.type(screen.getByRole('textbox', { name: 'Summary' }), 'On names');
      await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));
      await userEvent.keyboard('Clean code');
      await screen.findByRole('option', { name: 'Add “Clean code”' });
      await userEvent.keyboard('{Enter}');
      await userEvent.type(screen.getByPlaceholderText("A book's title or author"), 'clean');
      await userEvent.click(await screen.findByRole('option', { name: /Clean Code/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Who sees it' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Followers' }));

      await userEvent.click(publishButton());

      await screen.findByText('At /posts/101');
      expect(publishPost).toHaveBeenCalledExactlyOnceWith(
        {
          title: 'Finished Clean Code',
          summary: 'On names',
          body: expect.stringMatching(/^## Names\s*$/),
          tags: ['Clean code'],
          bookKey: 'OL17618370W',
          visibility: 'followers',
          coverImageId: null,
        },
        expect.any(String)
      );
      expect(uploadImageFile).not.toHaveBeenCalled();
      expect(localStorage.getItem(`post-draft:${SIGNED_IN_USER.id}`)).toBeNull();
    });

    test('uploads the chosen cover, then sends its id with the post', async () => {
      renderNewPostPage();
      const cover = makeImageFile();
      await userEvent.upload(await screen.findByLabelText('Cover image'), cover);
      await writeTitleAndBody('Finished Clean Code', 'On names');

      await userEvent.click(publishButton());

      await screen.findByText('At /posts/101');
      expect(uploadImageFile).toHaveBeenCalledExactlyOnceWith(cover);
      expect(publishPost).toHaveBeenCalledWith(
        expect.objectContaining({ coverImageId: coverImage.id }),
        expect.any(String)
      );
    });

    test("uploads the cover once when the post is sent again after it couldn't be", async () => {
      vi.mocked(publishPost).mockReturnValueOnce(errAsync({ type: 'NETWORK_ERROR' }));
      renderNewPostPage();
      await userEvent.upload(await screen.findByLabelText('Cover image'), makeImageFile());
      await writeTitleAndBody('Finished Clean Code', 'On names');
      await userEvent.click(publishButton());
      await waitFor(() => expect(notify.error).toHaveBeenCalled());

      await userEvent.click(publishButton());

      await screen.findByText('At /posts/101');
      expect(uploadImageFile).toHaveBeenCalledOnce();
    });

    test("sends the same Idempotency-Key when the post is sent again after it couldn't be", async () => {
      vi.mocked(publishPost).mockReturnValueOnce(errAsync({ type: 'NETWORK_ERROR' }));
      renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', 'On names');
      await userEvent.click(publishButton());
      await waitFor(() => expect(notify.error).toHaveBeenCalled());

      await userEvent.click(publishButton());

      await screen.findByText('At /posts/101');
      const [firstKey, secondKey] = vi.mocked(publishPost).mock.calls.map(([, key]) => key);
      expect(secondKey).toBe(firstKey);
    });

    test("sends the Idempotency-Key kept with the draft when the post is sent from the page opened again", async () => {
      vi.mocked(publishPost).mockReturnValueOnce(errAsync({ type: 'NETWORK_ERROR' }));
      const page = renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', 'On names');
      await userEvent.click(publishButton());
      await waitFor(() => expect(notify.error).toHaveBeenCalled());
      page.unmount();
      renderNewPostPage();
      await screen.findByText('Draft saved');

      await userEvent.click(publishButton());

      await screen.findByText('At /posts/101');
      const [firstKey, secondKey] = vi.mocked(publishPost).mock.calls.map(([, key]) => key);
      expect(secondKey).toBe(firstKey);
    });

    test('sends a new Idempotency-Key for the next post after one is published', async () => {
      const page = renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', 'On names');
      await userEvent.click(publishButton());
      await screen.findByText('At /posts/101');
      page.unmount();
      renderNewPostPage();
      await writeTitleAndBody('Refactoring', 'On small steps');

      await userEvent.click(publishButton());

      await waitFor(() => expect(publishPost).toHaveBeenCalledTimes(2));
      const [firstKey, secondKey] = vi.mocked(publishPost).mock.calls.map(([, key]) => key);
      expect(secondKey).not.toBe(firstKey);
    });

    test('notifies that the post was already published, and goes to it, when an earlier attempt published it', async () => {
      vi.mocked(publishPost).mockReturnValue(
        okAsync({ post: makePost(101, 'Finished Clean Code'), isReplayed: true })
      );
      renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', 'On names');

      await userEvent.click(publishButton());

      await screen.findByText('At /posts/101');
      expect(notify.info).toHaveBeenCalledExactlyOnceWith(
        'This post was already published. To change it, find it among your posts and choose Edit.'
      );
    });

    test('asks for a title without sending the post when it has none', async () => {
      renderNewPostPage();
      await userEvent.click(await screen.findByRole('textbox', { name: 'Body' }));
      await userEvent.keyboard('On names');

      await userEvent.click(publishButton());

      screen.getByText('Write a title.');
      expect(publishPost).not.toHaveBeenCalled();
    });

    test('refuses a cover over 5 MB without uploading it', async () => {
      renderNewPostPage();

      await userEvent.upload(
        await screen.findByLabelText('Cover image'),
        makeImageFile('image/png', 5 * 1024 * 1024 + 1)
      );

      screen.getByText('Choose an image of up to 5 MB.');
      expect(screen.queryByRole('img', { name: 'The cover' })).toBeNull();
    });

    test('notifies why the post was not sent, and keeps the draft, for NETWORK_ERROR', async () => {
      vi.mocked(publishPost).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));
      renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', 'On names');

      await userEvent.click(publishButton());

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledWith("Can't reach the server. Check your connection.")
      );
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveProperty(
        'value',
        'Finished Clean Code'
      );
      expect(localStorage.getItem(`post-draft:${SIGNED_IN_USER.id}`)).not.toBeNull();
    });

    test('shows UNKNOWN_BOOK under the book', async () => {
      vi.mocked(publishPost).mockReturnValue(
        errAsync({ code: 'UNKNOWN_BOOK', message: 'The catalog has no such book' })
      );
      renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', 'On names');

      await userEvent.click(publishButton());

      await screen.findByText("This book isn't in the catalog. Choose another one.");
    });

    test('shows the issues of INVALID_BODY under their fields', async () => {
      vi.mocked(publishPost).mockReturnValue(
        errAsync({
          code: 'INVALID_BODY',
          message: 'The body is invalid',
          issues: [{ code: 'too_big', path: ['title'], message: 'Write 1 to 150 characters.' }],
        })
      );
      renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', 'On names');

      await userEvent.click(publishButton());

      await screen.findByText('Write 1 to 150 characters.');
    });

    test('disables Publish while the post is sent', async () => {
      vi.mocked(uploadImageFile).mockReturnValue(new ResultAsync(new Promise(() => {})));
      renderNewPostPage();
      await userEvent.upload(await screen.findByLabelText('Cover image'), makeImageFile());
      await writeTitleAndBody('Finished Clean Code', 'On names');

      await userEvent.click(publishButton());

      const publishing = await screen.findByRole('button', { name: 'Publishing…' });
      expect(publishing).toHaveProperty('disabled', true);
    });
  });

  describe('the preview', () => {
    test('shows the post as its page will, and Edit goes back to what was written', async () => {
      renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', '/h2{Enter}Names');

      await userEvent.click(screen.getByRole('button', { name: 'Preview' }));

      const preview = screen.getByRole('article', { name: 'Preview' });
      within(preview).getByRole('heading', { level: 1, name: 'Finished Clean Code' });
      within(preview).getByRole('heading', { level: 3, name: 'Names' });
      within(preview).getByRole('link', { name: SIGNED_IN_USER.name });
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      expect(screen.queryByRole('article', { name: 'Preview' })).toBeNull();
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveProperty(
        'value',
        'Finished Clean Code'
      );
    });
  });
});
