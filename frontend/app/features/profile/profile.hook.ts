import { useEffect, useState } from 'react';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { GetProfileError, Profile, RefreshError } from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchProfile } from './profile.data';

export type ProfileSectionName = Exclude<keyof Profile, 'user'>;

export type ProfileState =
  | { status: 'loading' }
  | { status: 'loaded'; profile: Profile }
  | { status: 'not-found' }
  | { status: 'failed'; message: string };

const SESSION_ENDED = 'Your session has ended. Log out and log in again to see the profile.';

/** Loads the profile of `userId` once it's known, e.g. after the session is restored. */
export function useProfile(userId: number | undefined) {
  const [profileState, setProfileState] = useState<ProfileState>({ status: 'loading' });

  useEffect(loadProfile, [userId]);

  return { profileState, setSection };

  function loadProfile() {
    if (userId === undefined) return;

    // A profile that arrives after the page moved on to another user's is dropped.
    let isCurrent = true;
    setProfileState({ status: 'loading' });
    withFreshAccessToken(() => fetchProfile(userId)).match(
      (profile) => {
        if (isCurrent) setProfileState({ status: 'loaded', profile });
      },
      (error) => {
        if (isCurrent) setProfileState(failedState(error));
      }
    );

    return () => {
      isCurrent = false;
    };
  }

  function setSection<K extends ProfileSectionName>(section: K, saved: Profile[K]) {
    setProfileState((current) => {
      if (current.status !== 'loaded') return current;

      const profile = { ...current.profile };
      profile[section] = saved;
      return { status: 'loaded', profile };
    });
  }
}

function failedState(error: GetProfileError | RefreshError | CallError): ProfileState {
  if ('type' in error) return { status: 'failed', message: callErrorMessage(error) };

  switch (error.code) {
    case 'USER_NOT_FOUND':
      return { status: 'not-found' };
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return { status: 'failed', message: SESSION_ENDED };
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return { status: 'failed', message: SOMETHING_WENT_WRONG };
    default:
      return { status: 'failed', message: unknownErrorMessage(error) };
  }
}
