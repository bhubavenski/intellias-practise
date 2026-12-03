import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Book, Post } from '~/api/generated';
import { notify } from '~/components/notify';
import { fetchBook } from '~/features/book/book.data';
import { NO_RATINGS } from '~/features/book/tests/no-ratings';
import { findBooks, findTags } from '~/features/catalog/catalog.data';
import { uploadImageFile } from '~/features/image/image.data';
import {
  loadDraft,
  loadDraftCoverFile,
  saveDraft,
  type PostDraft,
} from '~/features/post-editor/post-draft.storage';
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

const newPostSlot = { userId: SIGNED_IN_USER.id };

/** The post as the API stores what `writeTitleAndBody('Finished Clean Code', 'On names')` wrote. */
const publishedAsWritten: Post = {
  ...makePost(101, 'Finished Clean Code'),
  summary: null,
  body: 'On names',
  coverImage: null,
};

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
      saveDraft(newPostSlot, {
        title: 'Finished Clean Code',
        summary: '',
        body: 'On names',
        tags: ['Software engineering'],
        book: cleanCode,
        visibility: 'followers',
        cover: { type: 'none' },
      });

      renderNewPostPage();

      const tags = await screen.findByRole('list', { name: 'Tags:' });
      within(tags).getByText('Software engineering');
      screen.getByText('Clean Code');
      expect(screen.getByRole('button', { name: 'Who sees it' }).textContent).toBe('Followers');
      screen.getByRole('button', { name: 'Browse File' });
    });

    test('shows the chosen cover when the page opens again before the post is published', async () => {
      const page = renderNewPostPage();
      await userEvent.upload(await screen.findByLabelText('Cover image'), makeImageFile());
      await screen.findByText('Draft saved');
      page.unmount();

      renderNewPostPage();

      const cover = await screen.findByRole('img', { name: 'The cover' });
      expect(cover.getAttribute('src')).toBe('blob:cover');
      expect(uploadImageFile).not.toHaveBeenCalled();
    });

    test('forgets the chosen cover on Discard', async () => {
      renderNewPostPage();
      await userEvent.upload(await screen.findByLabelText('Cover image'), makeImageFile());
      await screen.findByText('Draft saved');

      await userEvent.click(screen.getByRole('button', { name: 'Discard draft' }));
      await userEvent.click(screen.getByRole('button', { name: 'Discard' }));

      expect(screen.queryByRole('img', { name: 'The cover' })).toBeNull();
      expect(await loadDraftCoverFile(newPostSlot)).toBeUndefined();
    });

    test('says when the browser refuses to keep the chosen cover', async () => {
      vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      });
      renderNewPostPage();

      await userEvent.upload(await screen.findByLabelText('Cover image'), makeImageFile());

      await screen.findByText("This browser can't keep the cover");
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

    test('forgets the chosen cover once the post is published', async () => {
      renderNewPostPage();
      await userEvent.upload(await screen.findByLabelText('Cover image'), makeImageFile());
      await writeTitleAndBody('Finished Clean Code', 'On names');

      await userEvent.click(publishButton());

      await screen.findByText('At /posts/101');
      expect(await loadDraftCoverFile(newPostSlot)).toBeUndefined();
    });

    test("uploads the cover once when the post is sent from the page opened again after it couldn't be", async () => {
      vi.mocked(publishPost).mockReturnValueOnce(errAsync({ type: 'NETWORK_ERROR' }));
      const page = renderNewPostPage();
      await userEvent.upload(await screen.findByLabelText('Cover image'), makeImageFile());
      await writeTitleAndBody('Finished Clean Code', 'On names');
      await userEvent.click(publishButton());
      await waitFor(() => expect(notify.error).toHaveBeenCalled());
      page.unmount();
      renderNewPostPage();
      await screen.findByText('Draft saved');

      await userEvent.click(publishButton());

      await screen.findByText('At /posts/101');
      expect(uploadImageFile).toHaveBeenCalledOnce();
      expect(publishPost).toHaveBeenLastCalledWith(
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

    describe('when an earlier attempt already published the post', () => {
      test('goes to the post, and notifies that it was already published, when nothing changed since', async () => {
        vi.mocked(publishPost).mockReturnValue(okAsync({ post: publishedAsWritten, isReplayed: true }));
        renderNewPostPage();
        await writeTitleAndBody('Finished Clean Code', 'On names');

        await userEvent.click(publishButton());

        await screen.findByText('At /posts/101');
        expect(notify.info).toHaveBeenCalledExactlyOnceWith(
          'Your earlier try already published this post.'
        );
      });

      test('goes to the post when the published one differs only in the case of a tag and the spaces around the title', async () => {
        const writtenDraft: PostDraft = {
          title: ' Finished Clean Code  ',
          summary: '',
          body: 'On names',
          tags: ['Clean Code'],
          book: null,
          visibility: 'public',
          cover: { type: 'none' },
        };
        const published: Post = { ...publishedAsWritten, tags: [{ id: 3, name: 'clean code' }] };
        vi.mocked(publishPost).mockReturnValue(okAsync({ post: published, isReplayed: true }));
        saveDraft(newPostSlot, writtenDraft);
        renderNewPostPage();
        await screen.findByText('Draft saved');

        await userEvent.click(publishButton());

        await screen.findByText('At /posts/101');
      });

      test('opens the edit of the published post with the title written after that attempt', async () => {
        const published: Post = { ...publishedAsWritten, title: 'Halfway through Clean Code' };
        vi.mocked(publishPost).mockReturnValue(okAsync({ post: published, isReplayed: true }));
        renderNewPostPage();
        await writeTitleAndBody('Finished Clean Code', 'On names');

        await userEvent.click(publishButton());

        await screen.findByText('At /posts/101/edit');
        expect(notify.warning).toHaveBeenCalledExactlyOnceWith(
          'Your earlier try already published this post, without the changes you made after it. ' +
            'Choose Save to add them, or Discard changes to keep the post as it was published.'
        );
        const draftOfEdit = loadDraft({ userId: SIGNED_IN_USER.id, postId: 101 });
        expect(draftOfEdit?.title).toBe('Finished Clean Code');
        expect(draftOfEdit?.idempotencyKey).toBeUndefined();
        expect(loadDraft(newPostSlot)).toBeUndefined();
      });

      test('opens the edit of the published post with the cover chosen after that attempt', async () => {
        const published: Post = {
          ...publishedAsWritten,
          coverImage: { id: '9d2e7c41-5a3b-4f6e-8c1d-2b3a4c5d6e7f', width: 1200, height: 800 },
        };
        vi.mocked(publishPost).mockReturnValue(okAsync({ post: published, isReplayed: true }));
        renderNewPostPage();
        await userEvent.upload(await screen.findByLabelText('Cover image'), makeImageFile());
        await writeTitleAndBody('Finished Clean Code', 'On names');

        await userEvent.click(publishButton());

        await screen.findByText('At /posts/101/edit');
        expect(loadDraft({ userId: SIGNED_IN_USER.id, postId: 101 })?.cover).toEqual({
          type: 'image',
          imageId: coverImage.id,
        });
      });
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

    test('notifies that the cover cannot be checked now, and keeps the draft, for IMAGE_SERVICE_UNAVAILABLE', async () => {
      vi.mocked(publishPost).mockReturnValue(
        errAsync({
          code: 'IMAGE_SERVICE_UNAVAILABLE',
          message: 'The images cannot be checked right now. Try again later.',
        })
      );
      renderNewPostPage();
      await writeTitleAndBody('Finished Clean Code', 'On names');

      await userEvent.click(publishButton());

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledWith(
          "The cover can't be checked right now. Try again in a minute; what you wrote stays here."
        )
      );
      expect(localStorage.getItem(`post-draft:${SIGNED_IN_USER.id}`)).not.toBeNull();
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
