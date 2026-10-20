import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithSession } from '~/tests/render-with-session';
import { signoutUser } from '~/features/auth/auth.data';
import { fetchProfile } from '~/features/profile/profile.data';
import { fakeSessionLoading, fakeSignedIn, fakeSignedOut, SIGNED_IN_USER } from '~/tests/session';
import Profile from '../profile';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/profile/profile.data');

const interests = [{ id: 1, name: 'Law' }];
const socialLinks = { linkedin: null, x: 'https://x.com/ivan_petrov' };

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchProfile).mockReturnValue(
    okAsync({
      user: SIGNED_IN_USER,
      email: null,
      bio: '',
      avatar: null,
      cover: null,
      interests,
      socialLinks,
      followedAuthors: [],
      followerCount: 0,
      followingCount: 0,
      followedByMe: false,
      postCount: 0,
      likeCount: 0,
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

function renderProfile(url = '/profile') {
  renderWithSession(
    <Routes>
      <Route path="/profile" element={<Profile />} />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    url
  );
}

describe('Profile', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderProfile();

    await screen.findByText('At /register?tab=login&redirectTo=%2Fprofile');
  });

  test('sends a user who logs out on the page to the landing page, not to log in', async () => {
    vi.mocked(signoutUser).mockReturnValue(okAsync(undefined));
    const user = userEvent.setup();
    renderProfile();
    const navbar = await screen.findByRole('banner');

    await user.click(await within(navbar).findByRole('button', { name: 'Log out' }));

    await screen.findByText('At /');
  });

  test('waits for the session, without sending the visitor away', () => {
    fakeSessionLoading();

    renderProfile();

    expect(screen.getByText('Loading your profile…')).toBeDefined();
    expect(screen.queryByText(/^At /)).toBeNull();
  });

  test("shows the signed-in user's name as the heading, with the interests and links from their profile", async () => {
    renderProfile();

    await screen.findByRole('heading', { level: 1, name: 'ivan' });
    const card = screen.getByRole('region', { name: 'ivan' });
    await within(card).findByText('Law');
    const x = within(card).getByRole('link', { name: 'X' });
    expect(x.getAttribute('href')).toBe(socialLinks.x);
    expect(screen.queryByText('Loading your profile…')).toBeNull();
    expect(fetchProfile).toHaveBeenCalledExactlyOnceWith(SIGNED_IN_USER.id);
  });

  test('opens the Posts tab, and the interests and links to edit in the Settings tab', async () => {
    const user = userEvent.setup();
    renderProfile();

    const posts = await screen.findByRole('tab', { name: 'Posts' });
    expect(posts.getAttribute('aria-selected')).toBe('true');
    await user.click(screen.getByRole('tab', { name: 'Settings' }));

    const interestsSection = await screen.findByRole('region', { name: 'Interests' });
    within(interestsSection).getByRole('button', { name: 'Edit Interests' });
    const linksSection = screen.getByRole('region', { name: 'Social links' });
    within(linksSection).getByRole('button', { name: 'Edit Social links' });
  });

  test('shows an error in the card when the profile fails to load', async () => {
    vi.mocked(fetchProfile).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));

    renderProfile();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe("Can't reach the server. Check your connection.");
    expect(within(screen.getByRole('region', { name: 'ivan' })).queryByRole('link')).toBeNull();
  });

  test('offers to delete the account in the Settings tab, confirmed with the password', async () => {
    renderProfile('/profile?tab=settings');

    const section = await screen.findByRole('region', { name: 'Delete account' });
    expect(within(section).getByLabelText('Password')).toBeDefined();
    expect(within(section).getByRole('button', { name: 'Delete account' })).toBeDefined();
  });
});
