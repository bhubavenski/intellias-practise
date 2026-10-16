import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, test } from 'vitest';
import { DEFAULT_AVATAR_URL, Navbar } from '../navbar';

afterEach(cleanup);

function renderNavbar(props: Parameters<typeof Navbar>[0] = {}) {
  render(
    <MemoryRouter>
      <Navbar {...props} />
    </MemoryRouter>
  );
}

function hrefOf(name: string) {
  return screen.getByRole('link', { name }).getAttribute('href');
}

describe('Navbar', () => {
  test('links the logo to the landing page', () => {
    renderNavbar();

    expect(hrefOf('Library Community home')).toBe('/');
  });

  test.todo('links each item to its section, once the sections exist');

  test('opens the Log In tab from "Sign in", and the Sign Up tab from "Join the community"', () => {
    renderNavbar();

    expect(hrefOf('Sign in')).toBe('/register?tab=login');
    expect(hrefOf('Join the community')).toBe('/register');
  });

  test('links the avatar to the profile page, with the dog with a book by default', () => {
    renderNavbar();
    const profile = screen.getByRole('link', { name: 'Profile' });

    expect(profile.getAttribute('href')).toBe('/profile');
    expect(profile.querySelector('img')?.getAttribute('src')).toBe(DEFAULT_AVATAR_URL);
  });

  test("shows the user's avatar when given", () => {
    renderNavbar({ avatarUrl: '/avatars/ivan.png' });

    expect(
      screen.getByRole('link', { name: 'Profile' }).querySelector('img')?.getAttribute('src')
    ).toBe('/avatars/ivan.png');
  });
});
