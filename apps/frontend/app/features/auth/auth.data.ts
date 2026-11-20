import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  getMe,
  refresh,
  register,
  signin,
  signout,
  type AccessToken,
  type Account,
  type AuthSession,
  type Credentials,
  type GetMeError,
  type RefreshError,
  type RegisterError,
  type Registration,
  type SigninError,
  type SignoutError,
} from '~/api/generated';

/** What the session keeps of the signed-in user. */
export type SessionUser = Pick<Account, 'id' | 'name' | 'avatar'>;

/*
 * The auth calls, on the SDK generated from packages/openapi/openapi.yaml. Their errors are the error bodies
 * the spec gives each operation (`code`), or a CallError (`type`) when there's no such body.
 */

export function registerUser(
  registration: Registration
): ResultAsync<AuthSession, RegisterError | CallError> {
  return send(register({ body: registration })).andThen(toResult);
}

export function signinUser(
  credentials: Credentials
): ResultAsync<AccessToken, SigninError | CallError> {
  return send(signin({ body: credentials })).andThen(toResult);
}

export function refreshAccessToken(): ResultAsync<AccessToken, RefreshError | CallError> {
  return send(refresh()).andThen(toResult);
}

export function signoutUser(): ResultAsync<void, SignoutError | CallError> {
  return send(signout()).andThen(toResult);
}

export function fetchCurrentUser(): ResultAsync<SessionUser, GetMeError | CallError> {
  return send(getMe())
    .andThen(toResult)
    .map(({ user }) => user);
}
