import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { vi } from 'vitest';
import { fetchCurrentUser, refreshAccessToken, type SessionUser } from '~/features/auth/auth.data';

/*
 * The session that the AuthProvider restores on load, faked through the auth calls. A test file
 * that uses these mocks the calls with `vi.mock('~/features/auth/auth.data')`.
 */

export const SIGNED_IN_USER: SessionUser = { id: 1, name: 'ivan', avatar: null };

export function fakeSignedIn(user: SessionUser = SIGNED_IN_USER) {
  vi.mocked(refreshAccessToken).mockReturnValue(okAsync({ accessToken: 'access-token' }));
  vi.mocked(fetchCurrentUser).mockReturnValue(okAsync(user));
}

export function fakeSignedOut() {
  vi.mocked(refreshAccessToken).mockReturnValue(
    errAsync({ code: 'MISSING_REFRESH_TOKEN', message: 'Missing refresh token' })
  );
}

export function fakeSessionLoading() {
  vi.mocked(refreshAccessToken).mockReturnValue(new ResultAsync(new Promise(() => {})));
}
