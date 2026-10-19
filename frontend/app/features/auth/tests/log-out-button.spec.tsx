import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, ok, okAsync, ResultAsync, type Result } from 'neverthrow';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CallError } from '~/api/errors';
import type { SignoutError } from '~/api/generated';
import { notify } from '~/components/notify';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn } from '~/tests/session';
import { signoutUser } from '../auth.data';
import { useAuth } from '../auth-provider';
import { LogOutButton } from '../log-out-button';

vi.mock('../auth.data');
vi.mock('~/components/notify');

beforeEach(() => {
  fakeSignedIn();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function SessionStatus() {
  const { status } = useAuth();

  return <p>Session: {status}</p>;
}

async function renderOnProfileAndLogOut() {
  const user = userEvent.setup();
  renderWithSession(
    <>
      <Routes>
        <Route path="/profile" element={<LogOutButton />} />
        <Route path="/" element={<h1>Landing page</h1>} />
      </Routes>
      <SessionStatus />
    </>,
    '/profile'
  );
  await screen.findByText('Session: signed-in');
  await user.click(screen.getByRole('button', { name: 'Log out' }));
}

describe('LogOutButton', () => {
  test('signs out with the API, and goes to the landing page signed out', async () => {
    vi.mocked(signoutUser).mockReturnValue(okAsync(undefined));

    await renderOnProfileAndLogOut();

    await screen.findByRole('heading', { name: 'Landing page' });
    expect(screen.getByText('Session: signed-out')).toBeDefined();
    expect(signoutUser).toHaveBeenCalledOnce();
  });

  test('disables the button while logging out', async () => {
    let finish!: (result: Result<void, SignoutError | CallError>) => void;
    vi.mocked(signoutUser).mockReturnValue(
      new ResultAsync(new Promise((resolve) => (finish = resolve)))
    );

    await renderOnProfileAndLogOut();

    expect(screen.getByRole('button', { name: 'Logging out…' })).toHaveProperty('disabled', true);
    await act(async () => finish(ok(undefined)));
    await screen.findByRole('heading', { name: 'Landing page' });
  });

  test.each<{ name: string; signoutError: SignoutError | CallError; message: string }>([
    {
      name: 'NETWORK_ERROR',
      signoutError: { type: 'NETWORK_ERROR' },
      message: "Can't reach the server. Check your connection.",
    },
    {
      name: 'INTERNAL_ERROR',
      signoutError: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      message: 'Something went wrong. Please try again.',
    },
  ])('stays signed in, on the page, and notifies $name', async ({ signoutError, message }) => {
    vi.mocked(signoutUser).mockReturnValue(errAsync(signoutError));

    await renderOnProfileAndLogOut();

    await waitFor(() => expect(notify.error).toHaveBeenCalledExactlyOnceWith(message));
    expect(screen.getByText('Session: signed-in')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Log out' })).toHaveProperty('disabled', false);
  });
});
