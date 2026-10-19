import { errAsync, type ResultAsync } from 'neverthrow';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { setAccessToken } from '~/api/client';
import type { CallError } from '~/api/errors';
import type { AuthSession, GetMeError, Image, SignoutError } from '~/api/generated';
import {
  fetchCurrentUser,
  refreshAccessToken,
  signoutUser,
  type SessionUser,
} from './auth.data';

type AuthState =
  | { status: 'loading'; user?: undefined }
  | { status: 'signed-in'; user: SessionUser }
  | { status: 'signed-out'; user?: undefined };

type AuthActions = {
  /** Starts the session with a user and their access token, as signing up answers them. */
  startSession(session: AuthSession): void;
  /** Loads the user with the access token, all that signing in answers, then starts the session. */
  startSessionWithToken(accessToken: string): ResultAsync<SessionUser, GetMeError | CallError>;
  signOut(): ResultAsync<void, SignoutError | CallError>;
  /** Shows the signed-in user's new avatar, e.g. in the navbar, once their profile saved it. */
  setAvatar(avatar: Image | null): void;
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

  return { ...state, startSession, startSessionWithToken, signOut, endSession, setAvatar };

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

  /** A user who has just signed up has no avatar yet. */
  function startSession({ user, accessToken }: AuthSession) {
    setAccessToken(accessToken);
    setState({ status: 'signed-in', user: { ...user, avatar: null } });
  }

  function startSessionWithToken(accessToken: string) {
    return loadUser(accessToken).map((user) => {
      setState({ status: 'signed-in', user });
      return user;
    });
  }

  function setAvatar(avatar: Image | null) {
    setState((current) =>
      current.status === 'signed-in' ? { ...current, user: { ...current.user, avatar } } : current
    );
  }

  function signOut() {
    return signoutUser().map(endSession);
  }

  async function endSession() {
    setAccessToken(undefined);
    setState(SIGNED_OUT);
    await navigate('/');
  }
}
