import { Navigate, useParams } from 'react-router';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { imageUrl } from '~/features/image/image.data';
import { ProfileCard } from '~/features/profile/profile-card';
import { useProfile } from '~/features/profile/profile.hook';
import { ProfileSections } from '~/features/profile/profile-sections';
import { ReaderNotFound } from '~/features/profile/reader-not-found';
import type { Route } from './+types/users.$id';

export const meta: Route.MetaFunction = () => [{ title: 'Reader · Library Community' }];

/** A path id that isn't a positive integer can't be a user's. */
const USER_ID = /^[1-9]\d*$/;

export default function UserProfile() {
  const { id } = useParams();
  const { status, user } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();
  const userId = id !== undefined && USER_ID.test(id) ? Number(id) : undefined;
  const isOwnProfile = user !== undefined && user.id === userId;
  const isSignedIn = status === 'signed-in';
  const { profileState } = useProfile(isSignedIn && !isOwnProfile ? userId : undefined);
  const profile = profileState.status === 'loaded' ? profileState.profile : undefined;
  const isNotFound = userId === undefined || profileState.status === 'not-found';
  const isLoading = !isNotFound && profileState.status === 'loading';
  const avatarUrl = profile?.avatar ? imageUrl(profile.avatar.id) : undefined;

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;
  if (isOwnProfile) return <Navigate to="/profile" replace />;

  return (
    <div className="min-h-screen bg-white font-display text-ink-950">
      <Navbar />
      <main
        aria-busy={isLoading}
        className="mb-2 min-h-[calc(100svh-4.75rem)] rounded-[2rem] border border-line bg-dots px-4 py-12 sm:mb-3 sm:py-16"
      >
        <div className="mx-auto flex max-w-xl flex-col gap-6">
          {isNotFound ? (
            <ReaderNotFound />
          ) : (
            <>
              {profile && <ProfileCard name={profile.user.name} caption="Reader" avatarUrl={avatarUrl} />}
              <ProfileSections profileState={profileState} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
