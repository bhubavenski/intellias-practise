import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { okAsync } from 'neverthrow';
import type { ReactNode } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Profile } from '~/api/generated';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn } from '~/tests/session';
import { fetchUserPosts } from '../profile-posts.data';
import { ProfileTabs } from '../profile-tabs';
import { profileWith } from './own-profile-sections';

vi.mock('~/features/auth/auth.data');
vi.mock('../profile-posts.data');

const martin = {
  id: 3,
  name: 'Robert C. Martin',
  openLibraryKey: 'OL239963A',
  topWork: 'Clean Code',
};

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchUserPosts).mockReturnValue(okAsync([]));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function CurrentSearch() {
  const { search } = useLocation();

  return <p>Search: {search}</p>;
}

function renderOwnTabs(url: string, profile: Profile = profileWith({})) {
  renderTabs(
    url,
    <ProfileTabs userId={7} profileState={{ status: 'loaded', profile }} onSaved={vi.fn()} />
  );
}

function renderReaderTabs(url: string, profile: Profile = profileWith({})) {
  renderTabs(url, <ProfileTabs userId={7} profileState={{ status: 'loaded', profile }} />);
}

function renderTabs(url: string, tabs: ReactNode) {
  renderWithSession(
    <Routes>
      <Route
        path="/profile"
        element={
          <>
            {tabs}
            <CurrentSearch />
          </>
        }
      />
    </Routes>,
    url
  );
}

function tabNames() {
  return screen.getAllByRole('tab').map((tab) => tab.textContent);
}

function selectedTab() {
  return screen.getAllByRole('tab').find((tab) => tab.getAttribute('aria-selected') === 'true');
}

describe('ProfileTabs', () => {
  test.each([
    { url: '/profile', why: 'without a tab in the URL' },
    { url: '/profile?tab=friends', why: 'for a tab that does not exist' },
  ])('opens Posts $why', ({ url }) => {
    renderOwnTabs(url);

    expect(selectedTab()?.textContent).toBe('Posts');
    screen.getByRole('tabpanel', { name: 'Posts' });
  });

  test('opens the tab that the URL names', () => {
    renderOwnTabs('/profile?tab=about');

    expect(selectedTab()?.textContent).toBe('About');
    screen.getByRole('tabpanel', { name: 'About' });
  });

  test('puts the chosen tab in the URL', async () => {
    const user = userEvent.setup();
    renderOwnTabs('/profile');

    await user.click(screen.getByRole('tab', { name: 'About' }));

    expect(selectedTab()?.textContent).toBe('About');
    screen.getByText('Search: ?tab=about');
  });

  test('shows the interests and the followed authors, with their best-known work, in About', () => {
    renderReaderTabs(
      '/profile?tab=about',
      profileWith({ interests: [{ id: 1, name: 'Law' }], followedAuthors: [martin] })
    );

    const panel = screen.getByRole('tabpanel', { name: 'About' });
    within(within(panel).getByRole('region', { name: 'Interests' })).getByText('Law');
    const authors = within(panel).getByRole('region', { name: 'Followed authors' });
    within(authors).getByText('Robert C. Martin');
    within(authors).getByText('Known for Clean Code');
  });

  test('shows Nothing here yet in About for a user without interests and followed authors', () => {
    renderReaderTabs('/profile?tab=about');

    within(screen.getByRole('tabpanel', { name: 'About' })).getByText('Nothing here yet');
  });

  describe("on the user's own profile", () => {
    test('has Posts, About and Settings', () => {
      renderOwnTabs('/profile');

      expect(tabNames()).toEqual(['Posts', 'About', 'Settings']);
    });

    test('shows the sections to edit and Delete account in Settings', () => {
      renderOwnTabs('/profile?tab=settings');

      const panel = screen.getByRole('tabpanel');
      within(panel).getByRole('button', { name: 'Edit Interests' });
      within(panel).getByRole('button', { name: 'Edit Social links' });
      within(panel).getByRole('region', { name: 'Delete account' });
    });
  });

  describe("on another user's profile", () => {
    test('has Posts and About, without Settings', () => {
      renderReaderTabs('/profile');

      expect(tabNames()).toEqual(['Posts', 'About']);
    });

    test('opens Posts for ?tab=settings', () => {
      renderReaderTabs('/profile?tab=settings');

      expect(selectedTab()?.textContent).toBe('Posts');
    });
  });
});
