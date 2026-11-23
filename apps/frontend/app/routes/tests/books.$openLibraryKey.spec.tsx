import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { BookDetails, BookReview } from '~/api/generated';
import { notify } from '~/components/notify';
import {
  fetchBook,
  fetchBookReviews,
  removeBookReview,
  writeBookReview,
} from '~/features/book/book.data';
import { NO_RATINGS } from '~/features/book/tests/no-ratings';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut } from '~/tests/session';
import BookRoute from '../books.$openLibraryKey';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/book/book.data');
vi.mock('~/components/notify');

const cleanCode: BookDetails = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
  area: 'architecture',
  tags: [
    { id: 6, name: 'Agile' },
    { id: 44, name: 'Clean code' },
  ],
  ratingSummary: NO_RATINGS,
  myReview: null,
};

const NO_SCALE_SCORES = {
  difficulty: null,
  depth: null,
  relevance: null,
  applicability: null,
  timeliness: null,
};

function makeReview(id: number, reviewer: string, overall: number, text = ''): BookReview {
  return {
    id,
    reviewer: { id: id + 100, name: reviewer, avatar: null },
    scores: { overall, ...NO_SCALE_SCORES },
    text,
    createdAt: '2026-10-12T09:30:00.000Z',
    updatedAt: '2026-10-12T09:30:00.000Z',
  };
}

const mariasReview = makeReview(12, 'maria', 5, 'The chapter on names changed how I review code.');

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchBook).mockReturnValue(okAsync(cleanCode));
  vi.mocked(fetchBookReviews).mockReturnValue(okAsync({ reviews: [], nextBefore: null }));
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

function renderBookPage(key: string) {
  renderWithSession(
    <Routes>
      <Route path="/books/:openLibraryKey" element={<BookRoute />} />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    `/books/${key}`
  );
}

describe('BookRoute', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderBookPage('OL17618370W');

    await screen.findByText('At /register?tab=login&redirectTo=%2Fbooks%2FOL17618370W');
  });

  test("shows the catalog's book with its cover, area and tags", async () => {
    renderBookPage('OL17618370W');

    await screen.findByRole('heading', { level: 1, name: 'Clean Code' });
    screen.getByRole('img', { name: 'Cover of Clean Code' });
    screen.getByText('Architecture and practices');
    screen.getByText('Agile');
    screen.getByText('Clean code');
    screen.getByText('2008');
    expect(fetchBook).toHaveBeenCalledExactlyOnceWith('OL17618370W');
  });

  test('links Create a post to the editor, with the book in the draft', async () => {
    renderBookPage('OL17618370W');

    const createPost = await screen.findByRole('link', { name: 'Create a post' });

    expect(createPost.getAttribute('href')).toBe('/posts/new?book=OL17618370W');
  });

  test('says that the book is not in the catalog for BOOK_NOT_FOUND', async () => {
    vi.mocked(fetchBook).mockReturnValue(
      errAsync({ code: 'BOOK_NOT_FOUND', message: 'Book not found' })
    );

    renderBookPage('OL893414W');

    await screen.findByText("This book isn't in the catalog.");
  });

  test("says that a key that isn't a work's is not in the catalog, without asking the API", async () => {
    renderBookPage('dune');

    await screen.findByText("This book isn't in the catalog.");
    expect(fetchBook).not.toHaveBeenCalled();
  });

  test('shows an error for INTERNAL_ERROR', async () => {
    vi.mocked(fetchBook).mockReturnValue(
      errAsync({ code: 'INTERNAL_ERROR', message: 'Internal server error' })
    );

    renderBookPage('OL17618370W');

    await screen.findByRole('alert');
  });

  describe('reviews', () => {
    test("shows the average and the number of scores of each scale, and the API's reviews", async () => {
      vi.mocked(fetchBook).mockReturnValue(
        okAsync({
          ...cleanCode,
          ratingSummary: {
            ...NO_RATINGS,
            overall: { average: 4.5, count: 2 },
            difficulty: { average: 2.3333, count: 3 },
          },
        })
      );
      vi.mocked(fetchBookReviews).mockReturnValue(
        okAsync({ reviews: [mariasReview], nextBefore: null })
      );

      renderBookPage('OL17618370W');

      await screen.findByText('2 reviews');
      const reviews = screen.getByRole('region', { name: 'Reviews' });
      within(reviews).getByText('2.3');
      within(reviews).getByText('(3)');
      await within(reviews).findByText('The chapter on names changed how I review code.');
      within(reviews).getByRole('link', { name: 'maria' });
    });

    test('loads the next page of reviews from Show more reviews', async () => {
      vi.mocked(fetchBookReviews)
        .mockReturnValueOnce(okAsync({ reviews: [mariasReview], nextBefore: 12 }))
        .mockReturnValueOnce(okAsync({ reviews: [makeReview(5, 'ivan', 3)], nextBefore: null }));
      renderBookPage('OL17618370W');

      await userEvent.click(await screen.findByRole('button', { name: 'Show more reviews' }));

      await screen.findByRole('link', { name: 'ivan' });
      expect(fetchBookReviews).toHaveBeenLastCalledWith('OL17618370W', 12);
      expect(screen.queryByRole('button', { name: 'Show more reviews' })).toBeNull();
    });

    test('saves a new review from the dialog, then loads the book again', async () => {
      vi.mocked(writeBookReview).mockReturnValue(okAsync(makeReview(20, 'ivan', 4)));
      renderBookPage('OL17618370W');

      await userEvent.click(await screen.findByRole('button', { name: /Leave a review/ }));
      const dialog = await screen.findByRole('dialog', { name: 'Review Clean Code' });
      const overall = within(dialog).getByRole('slider', { name: 'Overall (required)' });
      fireEvent.change(overall, { target: { value: '4' } });
      await userEvent.type(within(dialog).getByRole('textbox'), 'Still worth it.');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(writeBookReview).toHaveBeenCalledExactlyOnceWith('OL17618370W', {
        scores: { overall: 4, ...NO_SCALE_SCORES },
        text: 'Still worth it.',
      });
      expect(fetchBook).toHaveBeenCalledTimes(2);
    });

    test("opens the dialog with the user's saved review, and deletes it", async () => {
      vi.mocked(fetchBook).mockReturnValue(
        okAsync({ ...cleanCode, myReview: makeReview(20, 'ivan', 2, 'Too long.') })
      );
      vi.mocked(removeBookReview).mockReturnValue(okAsync(undefined));
      renderBookPage('OL17618370W');

      await userEvent.click(await screen.findByRole('button', { name: /Edit your review/ }));
      const dialog = await screen.findByRole('dialog', { name: 'Edit your review of Clean Code' });
      expect(within(dialog).getByRole('textbox')).toHaveProperty('value', 'Too long.');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Delete review' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(removeBookReview).toHaveBeenCalledExactlyOnceWith('OL17618370W');
    });

    test('keeps the dialog open with what was filled in when the session has ended', async () => {
      vi.mocked(writeBookReview).mockReturnValue(
        errAsync({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' })
      );
      renderBookPage('OL17618370W');

      await userEvent.click(await screen.findByRole('button', { name: /Leave a review/ }));
      const dialog = await screen.findByRole('dialog');
      const overall = within(dialog).getByRole('slider', { name: 'Overall (required)' });
      fireEvent.change(overall, { target: { value: '5' } });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledExactlyOnceWith(
          'Your session has ended. Log out and log in again to review the book.'
        )
      );
      expect(screen.getByRole('dialog')).toBeDefined();
    });
  });
});
