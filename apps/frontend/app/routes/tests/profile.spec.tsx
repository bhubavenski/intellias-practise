import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Profile as ProfileData } from '~/api/generated';
import { notify } from '~/components/notify';
import { renderWithSession } from '~/tests/render-with-session';
import { signoutUser } from '~/features/auth/auth.data';
import {
  fetchFollowing,
  fetchProfile,
  saveBio,
  setUserFollowed,
} from '~/features/profile/profile.data';
import { fakeSessionLoading, fakeSignedIn, fakeSignedOut, SIGNED_IN_USER } from '~/tests/session';
import Profile from '../profile';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/profile/profile.data');
vi.mock('~/components/notify');

const interests = [{ id: 1, name: 'Law' }];

const maria = { user: { id: 8, name: 'maria' }, avatar: null };
const petar = { user: { id: 9, name: 'petar' }, avatar: null };
const socialLinks = { linkedin: null, x: 'https://x.com/ivan_petrov' };

const ownProfile: ProfileData = {
  user: SIGNED_IN_USER,
  email: null,
  bio: '',
  avatar: null,
  cover: null,
  interests,
  socialLinks,
  followedAuthors: [],
  followerCount: 0,
  followingCount: 2,
  followedByMe: false,
  postCount: 0,
  likeCount: 0,
};

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchProfile).mockReturnValue(okAsync(ownProfile));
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

  describe('the users followed', () => {
    async function openFollowing() {
      await userEvent.click(await screen.findByRole('button', { name: 'Following: 2' }));
      return screen.findByRole('dialog', { name: 'Following' });
    }

    test('opens the users the user follows, with links to their profiles, from the Following number', async () => {
      vi.mocked(fetchFollowing).mockReturnValue(okAsync({ users: [maria, petar], nextOffset: null }));
      renderProfile();

      const dialog = await openFollowing();

      const link = await within(dialog).findByRole('link', { name: 'maria' });
      expect(link.getAttribute('href')).toBe('/users/8');
      within(dialog).getByRole('link', { name: 'petar' });
      expect(fetchFollowing).toHaveBeenCalledExactlyOnceWith(0);
    });

    test('unfollows a user, keeps them in the list to follow again, and counts one user less', async () => {
      vi.mocked(fetchFollowing).mockReturnValue(okAsync({ users: [maria, petar], nextOffset: null }));
      vi.mocked(setUserFollowed).mockReturnValue(okAsync(undefined));
      renderProfile();
      const dialog = await openFollowing();

      await userEvent.click(await within(dialog).findByRole('button', { name: 'Unfollow maria' }));

      within(dialog).getByRole('button', { name: 'Follow maria' });
      screen.getByRole('button', { name: 'Following: 1', hidden: true });
      expect(setUserFollowed).toHaveBeenCalledExactlyOnceWith(8, false);
    });

    test('shows the user followed again when the API refuses the unfollow, and notifies why', async () => {
      vi.mocked(fetchFollowing).mockReturnValue(okAsync({ users: [maria], nextOffset: null }));
      vi.mocked(setUserFollowed).mockReturnValue(
        errAsync({ code: 'USER_NOT_FOUND', message: 'User not found' })
      );
      renderProfile();
      const dialog = await openFollowing();

      await userEvent.click(await within(dialog).findByRole('button', { name: 'Unfollow maria' }));

      await within(dialog).findByRole('button', { name: 'Unfollow maria' });
      screen.getByRole('button', { name: 'Following: 2', hidden: true });
      expect(notify.error).toHaveBeenCalledWith('This reader no longer exists.');
    });

    test('asks for the next page from fewer places when users were unfollowed from the list', async () => {
      vi.mocked(fetchFollowing)
        .mockReturnValueOnce(okAsync({ users: [maria, petar], nextOffset: 2 }))
        .mockReturnValueOnce(
          okAsync({ users: [{ user: { id: 10, name: 'stefan' }, avatar: null }], nextOffset: null })
        );
      vi.mocked(setUserFollowed).mockReturnValue(okAsync(undefined));
      renderProfile();
      const dialog = await openFollowing();
      await userEvent.click(await within(dialog).findByRole('button', { name: 'Unfollow maria' }));

      await userEvent.click(within(dialog).getByRole('button', { name: 'Show more' }));

      await within(dialog).findByRole('link', { name: 'stefan' });
      expect(fetchFollowing).toHaveBeenLastCalledWith(1);
    });

    test('says so when the user follows no one', async () => {
      vi.mocked(fetchFollowing).mockReturnValue(okAsync({ users: [], nextOffset: null }));
      renderProfile();

      const dialog = await openFollowing();

      await within(dialog).findByText('You follow no one yet');
    });
  });

  describe('the bio', () => {
    function fakeProfileWithBio(bio: string) {
      vi.mocked(fetchProfile).mockReturnValue(okAsync({ ...ownProfile, bio }));
    }

    test('edits the bio from its pencil, and shows it as the API stored it', async () => {
      fakeProfileWithBio('I read about law.');
      vi.mocked(saveBio).mockReturnValue(okAsync('I read about law and ethics.'));
      renderProfile();

      await userEvent.click(await screen.findByRole('button', { name: 'Edit bio' }));
      const field = screen.getByRole('textbox', { name: 'Bio' });
      expect(field).toHaveProperty('value', 'I read about law.');
      await userEvent.type(field, ' And ethics.  ');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await screen.findByText('I read about law and ethics.');
      expect(screen.queryByRole('textbox', { name: 'Bio' })).toBeNull();
      expect(saveBio).toHaveBeenCalledExactlyOnceWith('I read about law. And ethics.  ');
    });

    test('counts the characters written, up to 400', async () => {
      renderProfile();

      await userEvent.click(await screen.findByRole('button', { name: 'Add a bio' }));
      await userEvent.type(screen.getByRole('textbox', { name: 'Bio' }), 'Law');

      screen.getByText('3 / 400');
      expect(screen.getByRole('textbox', { name: 'Bio' }).getAttribute('maxlength')).toBe('400');
    });

    test('adds a bio from Add a bio when there is none', async () => {
      vi.mocked(saveBio).mockReturnValue(okAsync('I read about law.'));
      renderProfile();

      await userEvent.click(await screen.findByRole('button', { name: 'Add a bio' }));
      await userEvent.type(screen.getByRole('textbox', { name: 'Bio' }), 'I read about law.');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await screen.findByText('I read about law.');
      expect(screen.queryByRole('button', { name: 'Add a bio' })).toBeNull();
    });

    test('removes the bio when the field is saved empty, and offers to add one', async () => {
      fakeProfileWithBio('I read about law.');
      vi.mocked(saveBio).mockReturnValue(okAsync(''));
      renderProfile();

      await userEvent.click(await screen.findByRole('button', { name: 'Edit bio' }));
      await userEvent.clear(screen.getByRole('textbox', { name: 'Bio' }));
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await screen.findByRole('button', { name: 'Add a bio' });
      expect(saveBio).toHaveBeenCalledExactlyOnceWith('');
    });

    test('keeps the bio as it was when the edit is cancelled', async () => {
      fakeProfileWithBio('I read about law.');
      renderProfile();

      await userEvent.click(await screen.findByRole('button', { name: 'Edit bio' }));
      await userEvent.type(screen.getByRole('textbox', { name: 'Bio' }), ' And ethics.');
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      screen.getByText('I read about law.');
      expect(saveBio).not.toHaveBeenCalled();
    });

    test('shows why the API refused the bio under the field, and keeps what was written', async () => {
      vi.mocked(saveBio).mockReturnValue(
        errAsync({
          code: 'INVALID_BODY',
          message: 'Invalid body',
          issues: [{ code: 'too_big', path: ['bio'], message: 'Write up to 400 characters.' }],
        })
      );
      renderProfile();

      await userEvent.click(await screen.findByRole('button', { name: 'Add a bio' }));
      await userEvent.type(screen.getByRole('textbox', { name: 'Bio' }), 'I read about law.');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await screen.findByText('Write up to 400 characters.');
      expect(screen.getByRole('textbox', { name: 'Bio' })).toHaveProperty(
        'value',
        'I read about law.'
      );
    });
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
