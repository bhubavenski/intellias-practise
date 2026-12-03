import { act, renderHook, waitFor } from '@testing-library/react';
import { errAsync, ok, okAsync, ResultAsync, type Result } from 'neverthrow';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { CallError } from '~/api/errors';
import type { GetProfileError, Profile } from '~/api/generated';
import { fetchProfile } from '../profile.data';
import { useProfile } from '../profile.hook';

vi.mock('~/features/auth/auth.data');
vi.mock('../profile.data');

afterEach(() => {
  vi.resetAllMocks();
});

function profileOf(id: number, name: string): Profile {
  return {
    user: { id, name },
    email: null,
    bio: '',
    avatar: null,
    cover: null,
    interests: [],
    socialLinks: { linkedin: null, x: null },
    followedAuthors: [],
    followerCount: 0,
    followingCount: 0,
    followedByMe: false,
    postCount: 0,
    likeCount: 0,
  };
}

function renderUseProfile(userId: number | undefined) {
  return renderHook(({ id }) => useProfile(id), { initialProps: { id: userId } });
}

describe('useProfile', () => {
  test('waits for the user id, without loading', () => {
    const { result } = renderUseProfile(undefined);

    expect(result.current.profileState).toEqual({ status: 'loading' });
    expect(fetchProfile).not.toHaveBeenCalled();
  });

  test('loads the profile once the user id is known', async () => {
    const ivan = profileOf(7, 'ivan');
    vi.mocked(fetchProfile).mockReturnValue(okAsync(ivan));
    const { result, rerender } = renderUseProfile(undefined);

    rerender({ id: 7 });

    await waitFor(() =>
      expect(result.current.profileState).toEqual({ status: 'loaded', profile: ivan })
    );
    expect(fetchProfile).toHaveBeenCalledExactlyOnceWith(7);
  });

  test('is not found for a user that does not exist', async () => {
    vi.mocked(fetchProfile).mockReturnValue(
      errAsync({ code: 'USER_NOT_FOUND', message: 'User not found' })
    );

    const { result } = renderUseProfile(8);

    await waitFor(() => expect(result.current.profileState).toEqual({ status: 'not-found' }));
  });

  test('fails with a message for the user', async () => {
    vi.mocked(fetchProfile).mockReturnValue(
      errAsync({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' })
    );

    const { result } = renderUseProfile(7);

    await waitFor(() =>
      expect(result.current.profileState).toEqual({
        status: 'failed',
        message: 'Your session has ended. Log out and log in again to see the profile.',
      })
    );
  });

  test('drops a profile that arrives after the page moved on to another user', async () => {
    let finishIvan!: (result: Result<Profile, GetProfileError | CallError>) => void;
    const maria = profileOf(8, 'maria');
    vi.mocked(fetchProfile)
      .mockReturnValueOnce(new ResultAsync(new Promise((resolve) => (finishIvan = resolve))))
      .mockReturnValueOnce(okAsync(maria));
    const { result, rerender } = renderUseProfile(7);

    rerender({ id: 8 });
    await waitFor(() =>
      expect(result.current.profileState).toEqual({ status: 'loaded', profile: maria })
    );
    await act(async () => finishIvan(ok(profileOf(7, 'ivan'))));

    expect(result.current.profileState).toEqual({ status: 'loaded', profile: maria });
  });

  test('keeps a section that was just saved', async () => {
    const ivan = profileOf(7, 'ivan');
    vi.mocked(fetchProfile).mockReturnValue(okAsync(ivan));
    const { result } = renderUseProfile(7);
    await waitFor(() => expect(result.current.profileState.status).toBe('loaded'));
    const saved = { linkedin: null, x: 'https://x.com/ivan_petrov' };

    act(() => result.current.setSection('socialLinks', saved));

    expect(result.current.profileState).toEqual({
      status: 'loaded',
      profile: { ...ivan, socialLinks: saved },
    });
  });
});
