import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithSession } from '~/tests/render-with-session';
import { signoutUser } from '~/features/auth/auth.data';
import { fakeSessionLoading, fakeSignedIn, fakeSignedOut } from '~/tests/session';
import Profile from '../profile';

vi.mock('~/features/auth/auth.data');

beforeEach(() => {
  fakeSignedIn();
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

  test('offers to delete the account, confirmed with the password', async () => {
    renderProfile();

    const section = await screen.findByRole('region', { name: 'Delete account' });
    expect(within(section).getByLabelText('Password')).toBeDefined();
    expect(within(section).getByRole('button', { name: 'Delete account' })).toBeDefined();
  });
});
