import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn } from '~/tests/session';
import { fetchUserPosts } from '../profile-posts.data';
import { ProfileTabs } from '../profile-tabs';
import { profileWith } from './own-profile-sections';

vi.mock('~/features/auth/auth.data');
vi.mock('../profile-posts.data');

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

function renderTabs(url: string) {
  renderWithSession(
    <Routes>
      <Route
        path="/profile"
        element={
          <>
            <ProfileTabs
              userId={7}
              profileState={{ status: 'loaded', profile: profileWith({}) }}
              onSaved={vi.fn()}
            />
            <CurrentSearch />
          </>
        }
      />
    </Routes>,
    url
  );
}

function selectedTab() {
  return screen.getAllByRole('tab').find((tab) => tab.getAttribute('aria-selected') === 'true');
}

describe('ProfileTabs', () => {
  test.each([
    { url: '/profile', why: 'without a tab in the URL' },
    { url: '/profile?tab=friends', why: 'for a tab that does not exist' },
  ])('opens Posts $why', ({ url }) => {
    renderTabs(url);

    expect(selectedTab()?.textContent).toBe('Posts');
    screen.getByRole('tabpanel', { name: 'Posts' });
  });

  test('opens the tab that the URL names', () => {
    renderTabs('/profile?tab=likes');

    expect(selectedTab()?.textContent).toBe('Likes');
    within(screen.getByRole('tabpanel', { name: 'Likes' })).getByText('No likes yet');
  });

  test('puts the chosen tab in the URL', async () => {
    const user = userEvent.setup();
    renderTabs('/profile');

    await user.click(screen.getByRole('tab', { name: 'Media' }));

    expect(selectedTab()?.textContent).toBe('Media');
    screen.getByText('Search: ?tab=media');
  });

  test('shows the sections to edit and Delete account in Settings', () => {
    renderTabs('/profile?tab=settings');

    const panel = screen.getByRole('tabpanel');
    within(panel).getByRole('button', { name: 'Edit Interests' });
    within(panel).getByRole('button', { name: 'Edit Social links' });
    within(panel).getByRole('region', { name: 'Delete account' });
  });

  test.todo("shows the user's featured project and lists their posts in Posts");
  test.todo('opens the featured project on View Project');
  test.todo('shows the photos and the videos that the user shares in Media');
  test.todo("lists the user's projects in Projects");
  test.todo('shows the posts that the user highlights in Highlights');
  test.todo('lists the posts that the user likes in Likes');
});
