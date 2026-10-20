import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSessionLoading, fakeSignedIn, fakeSignedOut, SIGNED_IN_USER } from '~/tests/session';
import { DEFAULT_AVATAR_URL } from '../avatar';
import { Navbar } from '../navbar';

vi.mock('~/features/auth/auth.data');

beforeEach(() => {
  fakeSignedOut();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function hrefOf(name: string) {
  return screen.getByRole('link', { name }).getAttribute('href');
}

function avatarOf(profileLink: HTMLElement) {
  return profileLink.querySelector('img')?.getAttribute('src');
}

describe('Navbar', () => {
  test('links the logo to the landing page', () => {
    renderWithSession(<Navbar />);

    expect(hrefOf('Library Community home')).toBe('/');
  });

  test('links "Create Post" to the new post page, also for a signed-out visitor', async () => {
    renderWithSession(<Navbar />);

    await screen.findByRole('link', { name: 'Sign in' });
    expect(hrefOf('Create Post')).toBe('/posts/new');
  });

  test('links "Library" to the library page, also for a signed-out visitor', async () => {
    renderWithSession(<Navbar />);

    await screen.findByRole('link', { name: 'Sign in' });
    expect(hrefOf('Library')).toBe('/library');
  });

  test.todo('links each other item to its section, once the sections exist');

  describe('signed out', () => {
    test('opens the Log In tab from "Sign in", and the Sign Up tab from "Join the community"', async () => {
      renderWithSession(<Navbar />);

      await screen.findByRole('link', { name: 'Sign in' });
      expect(hrefOf('Sign in')).toBe('/register?tab=login');
      expect(hrefOf('Join the community')).toBe('/register');
    });

    test('shows neither the avatar nor "Log out"', async () => {
      renderWithSession(<Navbar />);

      await screen.findByRole('link', { name: 'Sign in' });
      expect(screen.queryByRole('link', { name: 'Profile' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull();
    });
  });

  describe('signed in', () => {
    beforeEach(() => {
      fakeSignedIn();
    });

    test('links the avatar to the profile page, with the dog with a book by default', async () => {
      renderWithSession(<Navbar />);

      const profile = await screen.findByRole('link', { name: 'Profile' });
      expect(profile.getAttribute('href')).toBe('/profile');
      expect(avatarOf(profile)).toBe(DEFAULT_AVATAR_URL);
    });

    test("shows the signed-in user's avatar from the API", async () => {
      const avatar = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };
      fakeSignedIn({ ...SIGNED_IN_USER, avatar });

      renderWithSession(<Navbar />);

      expect(avatarOf(await screen.findByRole('link', { name: 'Profile' }))).toBe(
        `http://localhost:3000/images/${avatar.id}`
      );
    });

    test('shows "Log out" instead of "Sign in" and "Join the community"', async () => {
      renderWithSession(<Navbar />);

      await screen.findByRole('button', { name: 'Log out' });
      expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Join the community' })).toBeNull();
    });
  });

  describe('while the session loads', () => {
    test('shows neither the links of a signed-out user nor those of a signed-in one', () => {
      fakeSessionLoading();

      renderWithSession(<Navbar />);

      expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
        'Library Community',
        'Feed',
        'Library',
        'Readers',
        'Create Post',
      ]);
      expect(screen.queryByRole('button')).toBeNull();
    });
  });
});
