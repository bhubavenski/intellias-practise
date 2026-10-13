import { errAsync, type ResultAsync } from 'neverthrow';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { setAccessToken } from '~/api/client';
import type { CallError } from '~/api/errors';
import type { AuthSession, GetMeError, SignoutError, User } from '~/api/generated';
import { fetchCurrentUser, refreshAccessToken, signoutUser } from './auth.data';

type AuthState =
  | { status: 'loading'; user?: undefined }
  | { status: 'signed-in'; user: User }
  | { status: 'signed-out'; user?: undefined };

type AuthActions = {
  /** Starts the session with a user and their access token, as signing up answers them. */
  startSession(session: AuthSession): void;
  /** Loads the user with the access token, all that signing in answers, then starts the session. */
  startSessionWithToken(accessToken: string): ResultAsync<User, GetMeError | CallError>;
  signOut(): ResultAsync<void, SignoutError | CallError>;
  /** Forgets the session and goes to the landing page, without calling /signout. */
  endSession(): Promise<void>;
};

export type AuthContextValue = AuthState & AuthActions;

const LOADING: AuthState = { status: 'loading' };
const SIGNED_OUT: AuthState = { status: 'signed-out' };

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Holds the signed-in user. The browser restores the session from the refresh token cookie once the
 * page has loaded, so the page renders as `loading` on the server and on its first render in the
 * browser, which has to match the server's HTML.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuthState();

  return <AuthContext value={auth}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth was called outside an AuthProvider');
  return auth;
}

function useAuthState(): AuthContextValue {
  const [state, setState] = useState<AuthState>(LOADING);
  const navigate = useNavigate();

  useEffect(restoreSession, []);

  return { ...state, startSession, startSessionWithToken, signOut, endSession };

  function restoreSession() {
    refreshAccessToken()
      .andThen(({ accessToken }) => loadUser(accessToken))
      .match(
        (user) => settleLoading({ status: 'signed-in', user }),
        () => settleLoading(SIGNED_OUT)
      );
  }

  /** Keeps a session that the user started while the old one was still being restored. */
  function settleLoading(restored: AuthState) {
    setState((current) => (current.status === 'loading' ? restored : current));
  }

  function loadUser(accessToken: string) {
    setAccessToken(accessToken);
    return fetchCurrentUser().orElse((error) => {
      setAccessToken(undefined);
      return errAsync(error);
    });
  }

  function startSession({ user, accessToken }: AuthSession) {
    setAccessToken(accessToken);
    setState({ status: 'signed-in', user });
  }

  function startSessionWithToken(accessToken: string) {
    return loadUser(accessToken).map((user) => {
      setState({ status: 'signed-in', user });
      return user;
    });
  }

  function signOut() {
    return signoutUser().map(endSession);
  }

  /**
   * Leaves for the landing page before forgetting the user: a protected page that saw the user
   * signed out would send them to log in instead.
   */
  async function endSession() {
    await navigate('/');
    setAccessToken(undefined);
    setState(SIGNED_OUT);
  }
}
