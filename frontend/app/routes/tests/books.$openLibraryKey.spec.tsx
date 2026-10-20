import { cleanup, screen } from '@testing-library/react';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { BookDetails } from '~/api/generated';
import { fetchBook } from '~/features/book/book.data';
import { NO_RATINGS } from '~/features/book/review-scales';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut } from '~/tests/session';
import BookRoute from '../books.$openLibraryKey';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/book/book.data');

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

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchBook).mockReturnValue(okAsync(cleanCode));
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

  test.todo("shows the book's average score and the number of its reviews");

  test.todo("lists the book's reviews, the newest first");
});
