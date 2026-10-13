import { errAsync, okAsync, type ResultAsync } from 'neverthrow';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import type { CallError } from '~/api/errors';
import type {
  DeleteAccountError,
  MissingRefreshTokenError,
  WrongPasswordError,
} from '~/api/generated';
import { withFreshAccessToken } from '../access-token';
import { refreshAccessToken } from '../auth.data';

vi.mock('../auth.data');
vi.mock('~/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('~/api/client')>()),
  setAccessToken: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
});

const expired: DeleteAccountError = {
  code: 'ACCESS_TOKEN_EXPIRED',
  message: 'Access token expired',
};

function callAnswering(...results: ResultAsync<string, DeleteAccountError | CallError>[]) {
  const call = vi.fn<() => ResultAsync<string, DeleteAccountError | CallError>>();
  for (const result of results) call.mockReturnValueOnce(result);
  return call;
}

describe('withFreshAccessToken', () => {
  test('passes the result of a call with a valid token through, without refreshing', async () => {
    const call = callAnswering(okAsync('done'));

    const result = await withFreshAccessToken(call);

    expect(result._unsafeUnwrap()).toBe('done');
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  test('passes an error other than an expired token through, without refreshing', async () => {
    const wrongPassword: WrongPasswordError = {
      code: 'WRONG_PASSWORD',
      message: 'Password is incorrect',
    };
    const call = callAnswering(errAsync(wrongPassword));

    const result = await withFreshAccessToken(call);

    expect(result._unsafeUnwrapErr()).toEqual(wrongPassword);
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  test('gets a new token for an expired one, and runs the call once more with it', async () => {
    vi.mocked(refreshAccessToken).mockReturnValue(okAsync({ accessToken: 'new-token' }));
    const call = callAnswering(errAsync(expired), okAsync('done'));

    const result = await withFreshAccessToken(call);

    expect(result._unsafeUnwrap()).toBe('done');
    expect(setAccessToken).toHaveBeenCalledWith('new-token');
    expect(call).toHaveBeenCalledTimes(2);
  });

  test('runs the call no more than twice, even when the new token has expired too', async () => {
    vi.mocked(refreshAccessToken).mockReturnValue(okAsync({ accessToken: 'new-token' }));
    const call = callAnswering(errAsync(expired), errAsync(expired));

    const result = await withFreshAccessToken(call);

    expect(result._unsafeUnwrapErr()).toEqual(expired);
    expect(call).toHaveBeenCalledTimes(2);
  });

  test('returns the error of the refresh when there is no new token', async () => {
    const missing: MissingRefreshTokenError = {
      code: 'MISSING_REFRESH_TOKEN',
      message: 'Missing refresh token',
    };
    vi.mocked(refreshAccessToken).mockReturnValue(errAsync(missing));
    const call = callAnswering(errAsync(expired));

    const result = await withFreshAccessToken(call);

    expect(result._unsafeUnwrapErr()).toEqual(missing);
    expect(call).toHaveBeenCalledOnce();
  });
});
