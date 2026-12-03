import { useState } from 'react';
import { Navigate } from 'react-router';
import type { Image } from '~/api/generated';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { ProfileAvatar } from '~/features/profile/profile-avatar';
import { ProfileBanner } from '~/features/profile/profile-banner';
import { FollowingDialog } from '~/features/profile/following-dialog';
import { PROFILE_FONT } from '~/features/profile/profile-layout';
import { ProfileOverview } from '~/features/profile/profile-overview';
import { ProfilePage } from '~/features/profile/profile-page';
import { ProfilePanel } from '~/features/profile/profile-panel';
import { ProfileSkeleton } from '~/features/profile/profile-skeleton';
import { ProfileTabs } from '~/features/profile/profile-tabs';
import { useProfile } from '~/features/profile/profile.hook';
import type { Route } from './+types/profile';

export const meta: Route.MetaFunction = () => [{ title: 'Your profile · Library Community' }];

export const links: Route.LinksFunction = () => [PROFILE_FONT];

export default function Profile() {
  const { status, user, setAvatar } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();
  const { profileState, setSection, countFollowing } = useProfile(user?.id);
  const [isFollowingOpen, setIsFollowingOpen] = useState(false);
  const isLoading = status === 'loading';
  const profile = profileState.status === 'loaded' ? profileState.profile : undefined;

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <ProfilePage isLoading={isLoading}>
      {user && (
        <>
          <ProfileBanner cover={profile?.cover} onCoverSaved={showSavedCover} />
          <ProfilePanel
            overview={
              <ProfileOverview
                name={user.name}
                profileState={profileState}
                avatar={<ProfileAvatar avatar={profile?.avatar} onSaved={showSavedAvatar} />}
                onOpenFollowing={openFollowing}
                onBioSaved={showSavedBio}
              />
            }
            tabs={<ProfileTabs userId={user.id} profileState={profileState} onSaved={setSection} />}
          />
          <FollowingDialog
            isOpen={isFollowingOpen}
            onClose={closeFollowing}
            onFollowedChange={countFollowing}
          />
        </>
      )}
      {isLoading && <ProfileSkeleton label="Loading your profile…" />}
    </ProfilePage>
  );

  function openFollowing() {
    setIsFollowingOpen(true);
  }

  function closeFollowing() {
    setIsFollowingOpen(false);
  }

  function showSavedBio(saved: string) {
    setSection('bio', saved);
  }

  function showSavedCover(saved: Image | null) {
    setSection('cover', saved);
  }

  function showSavedAvatar(saved: Image | null) {
    setSection('avatar', saved);
    setAvatar(saved);
  }
}
