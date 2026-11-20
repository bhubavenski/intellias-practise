import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Profile } from '~/api/generated';
import { notify } from '~/components/notify';
import { fetchProfile, setUserFollowed } from '~/features/profile/profile.data';
import { fetchUserPosts } from '~/features/profile/profile-posts.data';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut, SIGNED_IN_USER } from '~/tests/session';
import UserProfile from '../users.$id';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/profile/profile.data');
vi.mock('~/features/profile/profile-posts.data');
vi.mock('~/components/notify');

const maria = { id: 8, name: 'maria' };
const interests = [{ id: 2, name: 'Ethics' }];
const socialLinks = { linkedin: 'https://www.linkedin.com/in/maria', x: null };
const bio = 'I read about the ethics of technology.';

function makeMariasProfile(follows: Partial<Profile> = {}): Profile {
  return {
    user: maria,
    email: null,
    bio,
    avatar: null,
    cover: null,
    interests,
    socialLinks,
    followedAuthors: [],
    followerCount: 4,
    followingCount: 2,
    followedByMe: false,
    postCount: 0,
    likeCount: 0,
    ...follows,
  };
}

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchProfile).mockReturnValue(okAsync(makeMariasProfile()));
  vi.mocked(fetchUserPosts).mockReturnValue(okAsync([]));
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

function shownFollowerCount() {
  const labels = screen.getAllByRole('term').map((term) => term.textContent);
  const values = screen.getAllByRole('definition').map((definition) => definition.textContent);
  return values[labels.indexOf('Followers')];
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

  test("shows the reader's name, bio and links, without Edit, Settings or Log out", async () => {
    renderUserProfile(8);

    const overview = await screen.findByRole('region', { name: 'maria' });
    within(overview).getByText(bio);
    expect(within(overview).queryByRole('button', { name: 'Edit bio' })).toBeNull();
    const linkedin = within(overview).getByRole('link', { name: 'LinkedIn' });
    expect(linkedin.getAttribute('href')).toBe(socialLinks.linkedin);
    expect(screen.queryByRole('button', { name: /Edit/ })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Settings' })).toBeNull();
    expect(within(screen.getByRole('main')).queryByRole('button', { name: 'Log out' })).toBeNull();
    expect(fetchProfile).toHaveBeenCalledExactlyOnceWith(8);
  });

  test("lists the reader's posts in Posts, and their interests in About", async () => {
    const user = userEvent.setup();
    renderUserProfile(8);

    await screen.findByText('The posts this reader writes will show here.');
    await user.click(screen.getByRole('tab', { name: 'About' }));

    within(screen.getByRole('region', { name: 'Interests' })).getByText('Ethics');
    expect(fetchUserPosts).toHaveBeenCalledExactlyOnceWith(8, {});
  });

  test("shows the profile's skeleton while the profile loads", () => {
    vi.mocked(fetchProfile).mockReturnValue(ResultAsync.fromSafePromise(new Promise(() => {})));

    renderUserProfile(8);

    screen.getByText('Loading the profile…');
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

  describe('following', () => {
    test('follows the reader with Follow, and counts the signed-in user among the followers', async () => {
      vi.mocked(setUserFollowed).mockReturnValue(okAsync(undefined));
      renderUserProfile(8);

      await userEvent.click(await screen.findByRole('button', { name: 'Follow' }));

      screen.getByRole('button', { name: 'Following' });
      expect(shownFollowerCount()).toBe('5');
      expect(setUserFollowed).toHaveBeenCalledExactlyOnceWith(8, true);
    });

    test('unfollows a followed reader with Following', async () => {
      vi.mocked(fetchProfile).mockReturnValue(
        okAsync(makeMariasProfile({ followerCount: 1, followedByMe: true }))
      );
      vi.mocked(setUserFollowed).mockReturnValue(okAsync(undefined));
      renderUserProfile(8);

      await userEvent.click(await screen.findByRole('button', { name: 'Following' }));

      screen.getByRole('button', { name: 'Follow' });
      expect(shownFollowerCount()).toBe('0');
      expect(setUserFollowed).toHaveBeenCalledExactlyOnceWith(8, false);
    });

    test('shows Follow again, with an error, when the follow fails', async () => {
      vi.mocked(setUserFollowed).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));
      renderUserProfile(8);

      await userEvent.click(await screen.findByRole('button', { name: 'Follow' }));

      await screen.findByRole('button', { name: 'Follow' });
      expect(shownFollowerCount()).toBe('4');
      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledWith("Can't reach the server. Check your connection.")
      );
    });
  });
});
