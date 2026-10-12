import { err, ok, ResultAsync, safeTry } from 'neverthrow';
import { CONFIG } from '~/config';

export type Credentials = { name: string; password: string };

export type User = { id: number; name: string };

type RegisterResponse = { user: User; accessToken: string };

type AccessTokenResponse = { accessToken: string };

type ValidationIssue = { path: (string | number)[]; message: string };

export type NetworkError = { type: 'NETWORK_ERROR' };
export type InvalidJson = { type: 'INVALID_JSON' };
export type UnexpectedStatus = { type: 'UNEXPECTED_STATUS'; status: number };
export type NameTaken = { type: 'NAME_TAKEN'; message: string };
export type InvalidBody = { type: 'INVALID_BODY'; issues: ValidationIssue[] };
export type WrongCredentials = { type: 'WRONG_CREDENTIALS'; message: string };
export type NotSignedIn = { type: 'NOT_SIGNED_IN'; message: string };

export type RegisterError = NetworkError | InvalidJson | UnexpectedStatus | NameTaken | InvalidBody;
export type SigninError = NetworkError | InvalidJson | UnexpectedStatus | WrongCredentials;
export type RefreshError = NetworkError | InvalidJson | UnexpectedStatus | NotSignedIn;
export type SignoutError = NetworkError | UnexpectedStatus;

function readJson<T>(response: Response) {
  return ResultAsync.fromPromise(
    response.json() as Promise<T>,
    (): InvalidJson => ({ type: 'INVALID_JSON' })
  );
}

export function registerUser(
  credentials: Credentials
): ResultAsync<RegisterResponse, RegisterError> {
  return safeTry(async function* () {
    const response = yield* ResultAsync.fromPromise(
      fetch(`${CONFIG.VITE_API_URL}/register`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      }),
      (): NetworkError => ({ type: 'NETWORK_ERROR' })
    );

    if (response.status === 201) {
      const body = yield* readJson<RegisterResponse>(response);
      return ok({ user: body.user, accessToken: body.accessToken });
    }

    if (response.status === 409) {
      const body = yield* readJson<{ errorMessage: string }>(response);
      return err<never, NameTaken>({ type: 'NAME_TAKEN', message: body.errorMessage });
    }

    if (response.status === 400) {
      const body = yield* readJson<{ error: ValidationIssue[] }>(response);
      return err<never, InvalidBody>({ type: 'INVALID_BODY', issues: body.error });
    }

    return err<never, UnexpectedStatus>({ type: 'UNEXPECTED_STATUS', status: response.status });
  });
}

export function signinUser(
  credentials: Credentials
): ResultAsync<AccessTokenResponse, SigninError> {
  return safeTry(async function* () {
    const response = yield* ResultAsync.fromPromise(
      fetch(`${CONFIG.VITE_API_URL}/signin`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      }),
      (): NetworkError => ({ type: 'NETWORK_ERROR' })
    );

    if (response.status === 200) {
      const body = yield* readJson<AccessTokenResponse>(response);
      return ok({ accessToken: body.accessToken });
    }

    if (response.status === 401) {
      const body = yield* readJson<{ error: string }>(response);
      return err<never, WrongCredentials>({ type: 'WRONG_CREDENTIALS', message: body.error });
    }

    return err<never, UnexpectedStatus>({ type: 'UNEXPECTED_STATUS', status: response.status });
  });
}

export function refreshAccessToken(): ResultAsync<AccessTokenResponse, RefreshError> {
  return safeTry(async function* () {
    const response = yield* ResultAsync.fromPromise(
      fetch(`${CONFIG.VITE_API_URL}/refresh`, { method: 'POST', credentials: 'include' }),
      (): NetworkError => ({ type: 'NETWORK_ERROR' })
    );

    if (response.status === 200) {
      const body = yield* readJson<AccessTokenResponse>(response);
      return ok({ accessToken: body.accessToken });
    }

    if (response.status === 401) {
      const body = yield* readJson<{ errorMessage: string }>(response);
      return err<never, NotSignedIn>({ type: 'NOT_SIGNED_IN', message: body.errorMessage });
    }

    return err<never, UnexpectedStatus>({ type: 'UNEXPECTED_STATUS', status: response.status });
  });
}

export function signoutUser(): ResultAsync<void, SignoutError> {
  return safeTry(async function* () {
    const response = yield* ResultAsync.fromPromise(
      fetch(`${CONFIG.VITE_API_URL}/signout`, { method: 'POST', credentials: 'include' }),
      (): NetworkError => ({ type: 'NETWORK_ERROR' })
    );

    if (response.status === 204) return ok();

    return err<never, UnexpectedStatus>({ type: 'UNEXPECTED_STATUS', status: response.status });
  });
}
