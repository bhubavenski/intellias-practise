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
    okAsync({ user: SIGNED_IN_USER, email: null, interests, socialLinks, followedAuthors: [] })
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

function renderProfile() {
  renderWithSession(
    <Routes>
      <Route path="/profile" element={<Profile />} />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    '/profile'
  );
}

describe('Profile', () => {
  test('sends a signed-out visitor to the Log In tab', async () => {
    fakeSignedOut();

    renderProfile();

    await screen.findByText('At /register?tab=login');
  });

  test('sends a user who logs out on the page to the landing page, not to log in', async () => {
    vi.mocked(signoutUser).mockReturnValue(okAsync(undefined));
    const user = userEvent.setup();
    renderProfile();
    const main = await screen.findByRole('main');

    await user.click(await within(main).findByRole('button', { name: 'Log out' }));

    await screen.findByText('At /');
  });

  test('waits for the session, without sending the visitor away', () => {
    fakeSessionLoading();

    renderProfile();

    expect(screen.getByText('Loading your profile…')).toBeDefined();
    expect(screen.queryByText(/^At /)).toBeNull();
  });

  test("shows the signed-in user's name, and a button to log out", async () => {
    renderProfile();

    await screen.findByRole('heading', { level: 1, name: 'Signed in as ivan' });
    expect(within(screen.getByRole('main')).getByRole('button', { name: 'Log out' })).toBeDefined();
    expect(screen.queryByText('Loading your profile…')).toBeNull();
  });

  test("shows the user's interests and social links, from their profile, to edit", async () => {
    renderProfile();

    const interestsSection = await screen.findByRole('region', { name: 'Interests' });
    within(interestsSection).getByText('Law');
    within(interestsSection).getByRole('button', { name: 'Edit Interests' });
    const linksSection = screen.getByRole('region', { name: 'Social links' });
    const x = within(linksSection).getByRole('link', { name: 'X' });
    expect(x.getAttribute('href')).toBe(socialLinks.x);
    within(linksSection).getByRole('button', { name: 'Edit Social links' });
    expect(fetchProfile).toHaveBeenCalledExactlyOnceWith(SIGNED_IN_USER.id);
  });

  test('shows an error in place of the sections when the profile fails to load', async () => {
    vi.mocked(fetchProfile).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));

    renderProfile();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe("Can't reach the server. Check your connection.");
    expect(screen.queryByRole('region', { name: 'Interests' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Social links' })).toBeNull();
  });

  test('offers to delete the account, confirmed with the password', async () => {
    renderProfile();

    const section = await screen.findByRole('region', { name: 'Delete account' });
    expect(within(section).getByLabelText('Password')).toBeDefined();
    expect(within(section).getByRole('button', { name: 'Delete account' })).toBeDefined();
  });
});
