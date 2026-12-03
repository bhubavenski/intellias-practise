import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { err, errAsync, okAsync, ResultAsync, type Result } from 'neverthrow';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import type { CallError } from '~/api/errors';
import type { AccessToken, GetMeError, RefreshError } from '~/api/generated';
import { fakeSessionLoading, fakeSignedIn, fakeSignedOut, SIGNED_IN_USER } from '~/tests/session';
import { fetchCurrentUser, refreshAccessToken, signoutUser } from '../auth.data';
import { AuthProvider, useAuth } from '../auth-provider';

vi.mock('../auth.data');
vi.mock('~/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('~/api/client')>()),
  setAccessToken: vi.fn(),
}));

const session = { user: { id: 2, name: 'maria' }, accessToken: 'signup-token' };

beforeEach(() => {
  fakeSignedOut();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function renderAuth() {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={['/profile']}>
        <AuthProvider>{children}</AuthProvider>
      </MemoryRouter>
    );
  }

  return renderHook(() => ({ auth: useAuth(), path: useLocation().pathname }), {
    wrapper: Wrapper,
  });
}

async function renderAuthOnceRestored() {
  const rendered = renderAuth();
  await waitFor(() => expect(rendered.result.current.auth.status).not.toBe('loading'));
  return rendered;
}

describe('AuthProvider', () => {
  describe('on load', () => {
    test('is loading, without a user, until the session is restored', () => {
      fakeSessionLoading();

      const { result } = renderAuth();

      expect(result.current.auth.status).toBe('loading');
      expect(result.current.auth.user).toBeUndefined();
    });

    test('restores the session from the refresh token cookie, and loads the user with its token', async () => {
      fakeSignedIn();

      const { result } = renderAuth();

      await waitFor(() => expect(result.current.auth.status).toBe('signed-in'));
      expect(result.current.auth.user).toEqual(SIGNED_IN_USER);
      expect(setAccessToken).toHaveBeenCalledWith('access-token');
      expect(fetchCurrentUser).toHaveBeenCalledOnce();
    });

    test.each<RefreshError | CallError>([
      { code: 'MISSING_REFRESH_TOKEN', message: 'Missing refresh token' },
      { code: 'REFRESH_TOKEN_EXPIRED', message: 'Refresh token expired' },
      { type: 'NETWORK_ERROR' },
    ])('is signed out when the session can’t be restored: %j', async (error) => {
      vi.mocked(refreshAccessToken).mockReturnValue(errAsync(error));

      const { result } = renderAuth();

      await waitFor(() => expect(result.current.auth.status).toBe('signed-out'));
      expect(fetchCurrentUser).not.toHaveBeenCalled();
    });

    test.each<GetMeError | CallError>([
      { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' },
      { type: 'NETWORK_ERROR' },
    ])('is signed out, and forgets the token, when the user can’t be loaded: %j', async (error) => {
      fakeSignedIn();
      vi.mocked(fetchCurrentUser).mockReturnValue(errAsync(error));

      const { result } = renderAuth();

      await waitFor(() => expect(result.current.auth.status).toBe('signed-out'));
      expect(setAccessToken).toHaveBeenLastCalledWith(undefined);
    });

    test('keeps a session started while the old one was being restored', async () => {
      let finishRefresh!: (result: Result<AccessToken, RefreshError | CallError>) => void;
      vi.mocked(refreshAccessToken).mockReturnValue(
        new ResultAsync(new Promise((resolve) => (finishRefresh = resolve)))
      );
      const { result } = renderAuth();

      act(() => result.current.auth.startSession(session));
      await act(async () =>
        finishRefresh(err({ code: 'MISSING_REFRESH_TOKEN', message: 'Missing refresh token' }))
      );

      expect(result.current.auth).toMatchObject({ status: 'signed-in', user: session.user });
    });
  });

  describe('startSession', () => {
    test('signs the new user in with the token from signing up', async () => {
      const { result } = await renderAuthOnceRestored();

      act(() => result.current.auth.startSession(session));

      expect(result.current.auth).toMatchObject({ status: 'signed-in', user: session.user });
      expect(setAccessToken).toHaveBeenLastCalledWith('signup-token');
    });

    test('starts the new user without an avatar', async () => {
      const { result } = await renderAuthOnceRestored();

      act(() => result.current.auth.startSession(session));

      expect(result.current.auth.user?.avatar).toBeNull();
    });
  });

  describe('startSessionWithToken', () => {
    test('loads the user with the token from signing in, and signs them in', async () => {
      const { result } = await renderAuthOnceRestored();
      vi.mocked(fetchCurrentUser).mockReturnValue(okAsync(SIGNED_IN_USER));

      const loaded = await act(() => result.current.auth.startSessionWithToken('signin-token'));

      expect(loaded._unsafeUnwrap()).toEqual(SIGNED_IN_USER);
      expect(result.current.auth).toMatchObject({ status: 'signed-in', user: SIGNED_IN_USER });
      expect(setAccessToken).toHaveBeenCalledWith('signin-token');
    });

    test('stays signed out, forgets the token and returns the error when the user can’t be loaded', async () => {
      const { result } = await renderAuthOnceRestored();
      vi.mocked(fetchCurrentUser).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));

      const loaded = await act(() => result.current.auth.startSessionWithToken('signin-token'));

      expect(loaded._unsafeUnwrapErr()).toEqual({ type: 'NETWORK_ERROR' });
      expect(result.current.auth.status).toBe('signed-out');
      expect(setAccessToken).toHaveBeenLastCalledWith(undefined);
    });
  });

  describe('signOut', () => {
    beforeEach(() => {
      fakeSignedIn();
    });

    test('signs out with the API, goes to the landing page and forgets the user', async () => {
      vi.mocked(signoutUser).mockReturnValue(okAsync(undefined));
      const { result } = await renderAuthOnceRestored();

      const signedOut = await act(() => result.current.auth.signOut());

      expect(signedOut.isOk()).toBe(true);
      expect(result.current.path).toBe('/');
      expect(result.current.auth.status).toBe('signed-out');
      expect(result.current.auth.user).toBeUndefined();
      expect(setAccessToken).toHaveBeenLastCalledWith(undefined);
    });

    test('stays signed in, on the same page, and returns the error when the API fails', async () => {
      vi.mocked(signoutUser).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));
      const { result } = await renderAuthOnceRestored();

      const signedOut = await act(() => result.current.auth.signOut());

      expect(signedOut._unsafeUnwrapErr()).toEqual({ type: 'NETWORK_ERROR' });
      expect(result.current.path).toBe('/profile');
      expect(result.current.auth).toMatchObject({ status: 'signed-in', user: SIGNED_IN_USER });
    });
  });

  describe('setAvatar', () => {
    test("replaces the signed-in user's avatar", async () => {
      const avatar = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };
      fakeSignedIn();
      const { result } = await renderAuthOnceRestored();

      act(() => result.current.auth.setAvatar(avatar));

      expect(result.current.auth.user).toEqual({ ...SIGNED_IN_USER, avatar });
    });

    test('keeps a signed-out user signed out', async () => {
      const { result } = await renderAuthOnceRestored();

      act(() => result.current.auth.setAvatar(null));

      expect(result.current.auth.status).toBe('signed-out');
      expect(result.current.auth.user).toBeUndefined();
    });
  });

  describe('endSession', () => {
    test('goes to the landing page and forgets the user, without calling the API', async () => {
      fakeSignedIn();
      const { result } = await renderAuthOnceRestored();

      await act(() => result.current.auth.endSession());

      expect(result.current.path).toBe('/');
      expect(result.current.auth.status).toBe('signed-out');
      expect(signoutUser).not.toHaveBeenCalled();
    });
  });
});

describe('useAuth', () => {
  test('throws outside an AuthProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useAuth())).toThrow('useAuth was called outside an AuthProvider');
  });
});
