import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn } from '~/tests/session';
import { ProfileTabs } from '../profile-tabs';
import { profileWith } from './own-profile-sections';

vi.mock('~/features/auth/auth.data');

beforeEach(() => {
  fakeSignedIn();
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
    within(screen.getByRole('tabpanel')).getByText('No posts yet');
  });

  test('opens the tab that the URL names', () => {
    renderTabs('/profile?tab=likes');

    expect(selectedTab()?.textContent).toBe('Likes');
    within(screen.getByRole('tabpanel')).getByText('No likes yet');
  });

  test('puts the chosen tab in the URL', async () => {
    const user = userEvent.setup();
    renderTabs('/profile');

    await user.click(screen.getByRole('tab', { name: 'Photos' }));

    expect(selectedTab()?.textContent).toBe('Photos');
    screen.getByText('Search: ?tab=photos');
  });

  test('shows the sections to edit and Delete account in Settings', () => {
    renderTabs('/profile?tab=settings');

    const panel = screen.getByRole('tabpanel');
    within(panel).getByRole('button', { name: 'Edit Interests' });
    within(panel).getByRole('button', { name: 'Edit Social links' });
    within(panel).getByRole('region', { name: 'Delete account' });
  });

  test.todo('follows the user on Follow');
  test.todo('opens a conversation with the user on Message');
  test.todo('adds the user as a friend on Add friend');
  test.todo("lists the user's posts in Posts");
  test.todo("shows the user's photos in Photos");
  test.todo("shows the user's videos in Videos");
  test.todo('lists the posts that the user likes in Likes');
});
