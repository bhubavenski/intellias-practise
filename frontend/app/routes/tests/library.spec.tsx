import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { BookArea, CountBooksResponse } from '~/api/generated';
import { fetchBookCounts, fetchRecommendations } from '~/features/library/library.data';
import { makeListedBook } from '~/features/library/tests/make-book';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut } from '~/tests/session';
import LibraryRoute from '../library';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/library/library.data');

const cleanCode = makeListedBook('Clean Code');
const learningReact = makeListedBook('Learning React', 'frontend');

function makeCounts(): CountBooksResponse {
  const areas: BookArea[] = ['languages', 'frontend', 'mobile'];
  return {
    areas: areas.map((area) => ({
      area,
      bookCount: area === 'frontend' ? 162 : 0,
      topBook: area === 'frontend' ? learningReact : null,
    })),
    tags: [],
  };
}

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchRecommendations).mockReturnValue(
    okAsync([{ book: cleanCode, matchingTags: [] }])
  );
  vi.mocked(fetchBookCounts).mockReturnValue(okAsync(makeCounts()));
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

function renderLibraryPage() {
  renderWithSession(
    <Routes>
      <Route path="/library" element={<LibraryRoute />} />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    '/library'
  );
}

describe('LibraryRoute', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderLibraryPage();

    await screen.findByText('At /register?tab=login&redirectTo=%2Flibrary');
  });

  test("shows the API's 4 recommended books, each cover linking to its book page", async () => {
    renderLibraryPage();

    const recommended = await screen.findByRole('region', { name: 'Recommended books' });
    const cover = await within(recommended).findByRole('img', { name: 'Cover of Clean Code' });

    expect(cover.closest('a')?.getAttribute('href')).toBe(`/books/${cleanCode.openLibraryKey}`);
    expect(fetchRecommendations).toHaveBeenCalledExactlyOnceWith(4);
  });

  test('links View all to the best rated books', async () => {
    renderLibraryPage();

    const viewAll = await screen.findByRole('link', { name: 'View all' });

    expect(viewAll.getAttribute('href')).toBe('/books?sort=rating');
  });

  test("shows each area with its best rated book's cover and its number of books", async () => {
    renderLibraryPage();

    const areas = await screen.findByRole('region', { name: 'Areas' });
    const frontend = await within(areas).findByRole('link', { name: 'Frontend' });

    expect(frontend.getAttribute('href')).toBe('/books?area=frontend');
    within(areas).getByRole('img', { name: 'Cover of Learning React' });
    within(areas).getByText('162 books');
  });

  test('shows the books of the search in the list', async () => {
    renderLibraryPage();

    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Area' }), 'mobile');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Title or author' }), ' flutter ');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    await screen.findByText('At /books?query=flutter&area=mobile');
  });

  test('shows why the recommendations failed, and the areas still', async () => {
    vi.mocked(fetchRecommendations).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));

    renderLibraryPage();

    await screen.findByText("Can't reach the server. Check your connection.");
    await screen.findByRole('link', { name: 'Frontend' });
  });

  test('offers "All areas", then each area of the catalog, in the search', async () => {
    renderLibraryPage();

    const areaSelect = await screen.findByRole('combobox', { name: 'Area' });
    const options = within(areaSelect)
      .getAllByRole('option')
      .map((option) => option.textContent);

    expect(options).toEqual([
      'All areas',
      'Languages',
      'Frontend',
      'Backend',
      'Mobile',
      'Databases',
      'Security',
      'DevOps and cloud',
      'Architecture and practices',
      'Testing',
      'Algorithms and CS',
      'AI and ML',
    ]);
  });
});
