import { errAsync, type ResultAsync } from 'neverthrow';
import { setAccessToken } from '~/api/client';
import type { CallError } from '~/api/errors';
import type { RefreshError } from '~/api/generated';
import { refreshAccessToken } from './auth.data';

/**
 * Runs a call that sends the access token, and once more with a new token when the API answers
 * that the token expired: it lasts 15 minutes, while a page can stay open for longer.
 */
export function withFreshAccessToken<T, E extends object>(
  call: () => ResultAsync<T, E>
): ResultAsync<T, E | RefreshError | CallError> {
  return call().orElse((error): ResultAsync<T, E | RefreshError | CallError> => {
    if (!isExpiredAccessToken(error)) return errAsync(error);

    return refreshAccessToken().andThen(({ accessToken }) => {
      setAccessToken(accessToken);
      return call();
    });
  });
}

function isExpiredAccessToken(error: object) {
  return 'code' in error && error.code === 'ACCESS_TOKEN_EXPIRED';
}
