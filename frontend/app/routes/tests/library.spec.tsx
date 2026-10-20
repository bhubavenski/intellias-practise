import { cleanup, screen, within } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut } from '~/tests/session';
import LibraryRoute from '../library';

vi.mock('~/features/auth/auth.data');

beforeEach(() => {
  fakeSignedIn();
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

  test('links a recommended cover to its book page', async () => {
    renderLibraryPage();

    const recommended = await screen.findByRole('region', { name: 'Recommended books' });
    const cleanCode = within(recommended).getByRole('link', { name: 'Cover of Clean Code' });

    expect(cleanCode.getAttribute('href')).toBe('/books/OL17618370W');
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

  test.todo('lists the books of the catalog that match the search');
  test.todo('shows the recommended books that the API picks');
  test.todo('shows all recommended books from View all');
  test.todo("shows an area's books from its card");
  test.todo('filters the areas from the Filter button');
});
