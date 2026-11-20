import { Navigate, useParams } from 'react-router';
import { ErrorAlert } from '~/components/ui/error-alert';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { FollowButton } from '~/features/profile/follow-button';
import { useFollowUser } from '~/features/profile/follow-user.hook';
import { ProfileCover } from '~/features/profile/profile-cover';
import { PROFILE_FONT } from '~/features/profile/profile-layout';
import { ProfileOverview } from '~/features/profile/profile-overview';
import { ProfilePage } from '~/features/profile/profile-page';
import { ProfilePanel } from '~/features/profile/profile-panel';
import { ProfilePicture } from '~/features/profile/profile-picture';
import { ProfileSkeleton } from '~/features/profile/profile-skeleton';
import { ProfileTabs } from '~/features/profile/profile-tabs';
import { useProfile } from '~/features/profile/profile.hook';
import { ReaderNotFound } from '~/features/profile/reader-not-found';
import type { Route } from './+types/users.$id';

export const meta: Route.MetaFunction = () => [{ title: 'Reader · Library Community' }];

export const links: Route.LinksFunction = () => [PROFILE_FONT];

/** A path id that isn't a positive integer can't be a user's. */
const USER_ID = /^[1-9]\d*$/;

const MESSAGE_PLACE = 'mx-auto max-w-xl py-12 sm:py-16';

export default function UserProfile() {
  const { id } = useParams();
  const { status, user } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();
  const userId = id !== undefined && USER_ID.test(id) ? Number(id) : undefined;
  const isOwnProfile = user !== undefined && user.id === userId;
  const isSignedIn = status === 'signed-in';
  const { profileState, showFollowed } = useProfile(
    isSignedIn && !isOwnProfile ? userId : undefined
  );
  const { setFollowed } = useFollowUser(userId, showFollowed);
  const profile = profileState.status === 'loaded' ? profileState.profile : undefined;
  const isNotFound = userId === undefined || profileState.status === 'not-found';
  const isLoading = !isNotFound && profileState.status === 'loading';
  const loadError = profileState.status === 'failed' ? profileState.message : undefined;

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;
  if (isOwnProfile) return <Navigate to="/profile" replace />;

  return (
    <ProfilePage isLoading={isLoading}>
      {isNotFound && (
        <div className={MESSAGE_PLACE}>
          <ReaderNotFound />
        </div>
      )}
      {loadError && (
        <div className={MESSAGE_PLACE}>
          <ErrorAlert>{loadError}</ErrorAlert>
        </div>
      )}
      {isLoading && <ProfileSkeleton label="Loading the profile…" />}
      {profile && (
        <>
          <ProfileCover cover={profile.cover} />
          <ProfilePanel
            overview={
              <ProfileOverview
                name={profile.user.name}
                profileState={profileState}
                avatar={<ProfilePicture avatar={profile.avatar} />}
                actions={
                  <FollowButton isFollowed={profile.followedByMe} onSetFollowed={setFollowed} />
                }
              />
            }
            tabs={<ProfileTabs userId={profile.user.id} profileState={profileState} />}
          />
        </>
      )}
    </ProfilePage>
  );
}
