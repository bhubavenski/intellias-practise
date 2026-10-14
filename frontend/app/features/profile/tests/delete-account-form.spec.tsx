import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, ok, okAsync, ResultAsync, type Result } from 'neverthrow';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CallError } from '~/api/errors';
import type { DeleteAccountError } from '~/api/generated';
import { refreshAccessToken } from '~/features/auth/auth.data';
import { useAuth } from '~/features/auth/auth-provider';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn } from '~/tests/session';
import { DeleteAccountForm } from '../delete-account-form';
import { deleteUserAccount } from '../profile.data';

vi.mock('~/features/auth/auth.data');
vi.mock('../profile.data');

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

function fieldLabelOf(element: HTMLElement) {
  return element.closest('label')?.firstChild?.textContent ?? undefined;
}

async function deleteWithPassword(password: string) {
  const user = userEvent.setup();
  renderWithSession(
    <>
      <Routes>
        <Route path="/profile" element={<DeleteAccountForm />} />
        <Route path="/" element={<h1>Landing page</h1>} />
      </Routes>
      <SessionStatus />
    </>,
    '/profile'
  );
  await screen.findByText('Session: signed-in');
  if (password) await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Delete account' }));
}

describe('DeleteAccountForm', () => {
  test('deletes the account with the password, and goes to the landing page signed out', async () => {
    vi.mocked(deleteUserAccount).mockReturnValue(okAsync(undefined));

    await deleteWithPassword('secret-1');

    await screen.findByRole('heading', { name: 'Landing page' });
    expect(screen.getByText('Session: signed-out')).toBeDefined();
    expect(deleteUserAccount).toHaveBeenCalledExactlyOnceWith('secret-1');
  });

  test('asks for the password, without deleting, when it is empty', async () => {
    await deleteWithPassword('');

    expect(fieldLabelOf(await screen.findByText('Enter your password'))).toBe('Password');
    expect(deleteUserAccount).not.toHaveBeenCalled();
  });

  test('disables the button while deleting', async () => {
    let finish!: (result: Result<void, DeleteAccountError | CallError>) => void;
    vi.mocked(deleteUserAccount).mockReturnValue(
      new ResultAsync(new Promise((resolve) => (finish = resolve)))
    );

    await deleteWithPassword('secret-1');

    const button = await screen.findByRole('button', { name: 'Deleting account…' });
    expect(button).toHaveProperty('disabled', true);
    await act(async () => finish(ok(undefined)));
    await screen.findByRole('heading', { name: 'Landing page' });
  });

  test('shows WRONG_PASSWORD under the password, and stays signed in', async () => {
    vi.mocked(deleteUserAccount).mockReturnValue(
      errAsync({ code: 'WRONG_PASSWORD', message: 'Password is incorrect' })
    );

    await deleteWithPassword('wrong-password');

    expect(fieldLabelOf(await screen.findByText('Password is incorrect'))).toBe('Password');
    expect(screen.getByText('Session: signed-in')).toBeDefined();
  });

  test('deletes the account after getting a new access token for an expired one', async () => {
    vi.mocked(deleteUserAccount)
      .mockReturnValueOnce(errAsync({ code: 'ACCESS_TOKEN_EXPIRED', message: 'Expired' }))
      .mockReturnValueOnce(okAsync(undefined));

    await deleteWithPassword('secret-1');

    await screen.findByRole('heading', { name: 'Landing page' });
    expect(deleteUserAccount).toHaveBeenCalledTimes(2);
  });

  test('asks to log in again, above the button, when the session has ended', async () => {
    vi.mocked(deleteUserAccount).mockReturnValue(
      errAsync({ code: 'ACCESS_TOKEN_EXPIRED', message: 'Expired' })
    );
    vi.mocked(refreshAccessToken)
      .mockReturnValueOnce(okAsync({ accessToken: 'access-token' }))
      .mockReturnValueOnce(
        errAsync({ code: 'REFRESH_TOKEN_EXPIRED', message: 'Refresh token expired' })
      );

    await deleteWithPassword('secret-1');

    const error = await screen.findByRole('alert');
    expect(error.textContent).toBe(
      'Your session has ended. Log out and log in again to delete your account.'
    );
  });

  test.each<{ name: string; deleteError: DeleteAccountError | CallError; message: string }>([
    {
      name: 'NETWORK_ERROR',
      deleteError: { type: 'NETWORK_ERROR' },
      message: "Can't reach the server. Check your connection.",
    },
    {
      name: 'INTERNAL_ERROR',
      deleteError: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      message: 'Something went wrong. Please try again.',
    },
    {
      name: 'a code from a newer API',
      deleteError: {
        code: 'ACCOUNT_LOCKED',
        message: 'Account locked',
      } as unknown as DeleteAccountError,
      message: 'Something went wrong. Please try again.',
    },
  ])('shows $name above the button', async ({ deleteError, message }) => {
    vi.mocked(deleteUserAccount).mockReturnValue(errAsync(deleteError));

    await deleteWithPassword('secret-1');

    expect((await screen.findByRole('alert')).textContent).toBe(message);
  });
});
