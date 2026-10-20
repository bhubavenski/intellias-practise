import { cleanup, screen, within } from '@testing-library/react';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchProfile } from '~/features/profile/profile.data';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut, SIGNED_IN_USER } from '~/tests/session';
import UserProfile from '../users.$id';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/profile/profile.data');

const maria = { id: 8, name: 'maria' };
const interests = [{ id: 2, name: 'Ethics' }];
const socialLinks = { linkedin: 'https://www.linkedin.com/in/maria', x: null };

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchProfile).mockReturnValue(
    okAsync({
      user: maria,
      email: null,
      avatar: null,
      cover: null,
      interests,
      socialLinks,
      followedAuthors: [],
      followerCount: 0,
      followingCount: 0,
      followedByMe: false,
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

function renderUserProfile(id: string | number) {
  renderWithSession(
    <Routes>
      <Route path="/users/:id" element={<UserProfile />} />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    `/users/${id}`
  );
}

describe('UserProfile', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderUserProfile(8);

    await screen.findByText('At /register?tab=login&redirectTo=%2Fusers%2F8');
  });

  test('sends the signed-in user to their own profile for their id', async () => {
    renderUserProfile(SIGNED_IN_USER.id);

    await screen.findByText('At /profile');
    expect(fetchProfile).not.toHaveBeenCalled();
  });

  test("shows the reader's name, interests and links, without Edit or Log out", async () => {
    renderUserProfile(8);

    await screen.findByRole('heading', { level: 1, name: 'Reader maria' });
    within(screen.getByRole('region', { name: 'Interests' })).getByText('Ethics');
    const section = screen.getByRole('region', { name: 'Social links' });
    const linkedin = within(section).getByRole('link', { name: 'LinkedIn' });
    expect(linkedin.getAttribute('href')).toBe(socialLinks.linkedin);
    expect(screen.queryByRole('button', { name: /Edit/ })).toBeNull();
    expect(within(screen.getByRole('main')).queryByRole('button', { name: 'Log out' })).toBeNull();
    expect(fetchProfile).toHaveBeenCalledExactlyOnceWith(8);
  });

  test("shows that the reader doesn't exist for an id nobody has", async () => {
    vi.mocked(fetchProfile).mockReturnValue(
      errAsync({ code: 'USER_NOT_FOUND', message: 'User not found' })
    );

    renderUserProfile(9);

    await screen.findByRole('heading', { level: 1, name: "This reader doesn't exist" });
  });

  test.each(['maria', '1.5', '0'])(
    "shows that the reader doesn't exist for the id %s, without loading a profile",
    async (id) => {
      renderUserProfile(id);

      await screen.findByRole('heading', { level: 1, name: "This reader doesn't exist" });
      expect(fetchProfile).not.toHaveBeenCalled();
    }
  );

  test('shows an error when the profile fails to load', async () => {
    vi.mocked(fetchProfile).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));

    renderUserProfile(8);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe("Can't reach the server. Check your connection.");
  });
});
