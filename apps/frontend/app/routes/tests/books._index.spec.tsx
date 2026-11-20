import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchBookCounts, fetchBookList } from '~/features/library/library.data';
import { makeListedBook } from '~/features/library/tests/make-book';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut } from '~/tests/session';
import BooksRoute from '../books._index';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/library/library.data');

const cleanCode = makeListedBook('Clean Code');
const react = { id: 43, name: 'React' };
const typeScript = { id: 12, name: 'TypeScript' };

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchBookList).mockReturnValue(okAsync({ books: [cleanCode], total: 1 }));
  vi.mocked(fetchBookCounts).mockReturnValue(
    okAsync({
      areas: [],
      tags: [
        { tag: react, bookCount: 10 },
        { tag: typeScript, bookCount: 4 },
      ],
    })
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

function renderBooksPage(url: string) {
  renderWithSession(
    <Routes>
      <Route
        path="/books"
        element={
          <>
            <BooksRoute />
            <CurrentAddress />
          </>
        }
      />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    url
  );
}

describe('BooksRoute', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderBooksPage('/books?area=frontend');

    await screen.findByText('At /register?tab=login&redirectTo=%2Fbooks%3Farea%3Dfrontend');
  });

  test("lists the books of the address's search and filters, with their number", async () => {
    renderBooksPage('/books?query=clean&area=frontend&tagId=43&difficulty=easy&sort=rating&page=3');

    await screen.findByRole('heading', { name: '1 book' });
    const list = screen.getByRole('region', { name: '1 book' });
    within(list).getByRole('link', { name: 'Clean Code' });
    within(list).getByText('4.5');
    expect(fetchBookList).toHaveBeenCalledWith({
      query: 'clean',
      area: ['frontend'],
      tagId: [43],
      difficultyMax: 2,
      sort: 'rating',
      limit: 20,
      offset: 40,
    });
  });

  test('keeps the search in the address, from the first page', async () => {
    renderBooksPage('/books?query=clean&page=2');

    const searchbox = await screen.findByRole('searchbox', { name: 'Title or author' });
    await userEvent.clear(searchbox);
    await userEvent.type(searchbox, 'refactoring');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    await screen.findByText('At /books?query=refactoring');
  });

  test('shows the order and every filter under the search, without a button to open them', async () => {
    renderBooksPage('/books');

    const selects = await screen.findAllByRole('combobox');

    expect(selects.map((select) => select.getAttribute('aria-label'))).toEqual([
      'Area',
      'Order',
      'Tag',
      'Rating',
      'Difficulty',
      'Practical value',
      'Timeliness',
      'Published',
    ]);
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  });

  test('adds a chosen tag to the address, and removes it from its button', async () => {
    renderBooksPage('/books?tagId=12');

    const tagSelect = await screen.findByRole('combobox', { name: 'Tag' });
    await screen.findByRole('option', { name: 'React (10)' });
    await userEvent.selectOptions(tagSelect, 'React (10)');
    await screen.findByText('At /books?tagId=12&tagId=43');
    await userEvent.click(screen.getByRole('button', { name: 'Remove the tag TypeScript' }));

    await screen.findByText('At /books?tagId=43');
  });

  test('keeps a chosen filter in the address', async () => {
    renderBooksPage('/books?sort=newest');

    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'Published' }),
      'Since 2015'
    );

    await screen.findByText('At /books?published=since-2015&sort=newest');
  });

  test('goes to another page from its number', async () => {
    vi.mocked(fetchBookList).mockReturnValue(okAsync({ books: [cleanCode], total: 95 }));
    renderBooksPage('/books?area=mobile');

    await userEvent.click(await screen.findByRole('button', { name: '5' }));

    await screen.findByText('At /books?area=mobile&page=5');
  });

  test('says when no books match', async () => {
    vi.mocked(fetchBookList).mockReturnValue(okAsync({ books: [], total: 0 }));

    renderBooksPage('/books?query=cobol');

    await screen.findByText('No books match');
  });

  test('shows why the list failed for INTERNAL_ERROR', async () => {
    vi.mocked(fetchBookList).mockReturnValue(
      errAsync({ code: 'INTERNAL_ERROR', message: 'Internal server error' })
    );

    renderBooksPage('/books');

    await screen.findByText('Something went wrong. Please try again.');
  });
});
