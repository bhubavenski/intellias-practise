import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedOut } from '~/tests/session';
import Home from '../home';

vi.mock('~/features/auth/auth.data');

beforeEach(() => {
  fakeSignedOut();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Home', () => {
  test('introduces Library Community and invites the reader to join', async () => {
    renderWithSession(<Home />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Read, note, and discuss all in one place' })
    ).toBeDefined();
    await screen.findByRole('link', { name: 'Sign in' });
    const ctas = screen.getAllByRole('link', { name: 'Join the community' });
    expect(ctas.map((cta) => cta.getAttribute('href'))).toEqual(['/register', '/register']);
  });
});
