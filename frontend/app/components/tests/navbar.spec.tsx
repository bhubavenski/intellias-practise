import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSessionLoading, fakeSignedIn, fakeSignedOut } from '~/tests/session';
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

  test.todo('links each item to its section, once the sections exist');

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

    test("shows the user's avatar when given", async () => {
      renderWithSession(<Navbar avatarUrl="/avatars/ivan.png" />);

      expect(avatarOf(await screen.findByRole('link', { name: 'Profile' }))).toBe(
        '/avatars/ivan.png'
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

      expect(screen.getAllByRole('link')).toHaveLength(1);
      expect(screen.queryByRole('button')).toBeNull();
    });
  });
});
