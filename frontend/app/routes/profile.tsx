import { Navigate } from 'react-router';
import type { Image } from '~/api/generated';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { ProfileBanner } from '~/features/profile/profile-banner';
import { COLUMN, COLUMNS, PANEL, TABS_COLUMN } from '~/features/profile/profile-layout';
import { ProfileOverview } from '~/features/profile/profile-overview';
import { PROFILE_PLACEHOLDERS } from '~/features/profile/profile-placeholders';
import { ProfileSkeleton } from '~/features/profile/profile-skeleton';
import { ProfileTabs } from '~/features/profile/profile-tabs';
import { useProfile } from '~/features/profile/profile.hook';
import type { Route } from './+types/profile';

export const meta: Route.MetaFunction = () => [{ title: 'Your profile · Library Community' }];

export const links: Route.LinksFunction = () => [
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Gantari:wght@400..700&family=Vujahday+Script&display=swap',
  },
];

export default function Profile() {
  const { status, user, setAvatar } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();
  const { profileState, setSection } = useProfile(user?.id);
  const isLoading = status === 'loading';
  const cover = profileState.status === 'loaded' ? profileState.profile.cover : undefined;

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className=" min-h-screen bg-white font-display text-ink-950">
      <Navbar />
      <main aria-busy={isLoading} className="mb-2 font-profile sm:mb-3">
        <div className="rounded-[30px] p-2 sm:rounded-[46px] sm:p-2.5">
          {user && (
            <>
              <ProfileBanner
                caption={PROFILE_PLACEHOLDERS.bannerCaption}
                cover={cover}
                onCoverSaved={showSavedCover}
              />
              <div className={PANEL}>
                <div className={COLUMNS}>
                  <div className={COLUMN}>
                    <ProfileOverview
                      name={user.name}
                      profileState={profileState}
                      onAvatarSaved={showSavedAvatar}
                    />
                  </div>
                  <div className={TABS_COLUMN}>
                    <ProfileTabs
                      userId={user.id}
                      profileState={profileState}
                      onSaved={setSection}
                    />
                  </div>
                </div>
              </div>
            </>
          )}
          {isLoading && <ProfileSkeleton />}
        </div>
      </main>
    </div>
  );

  function showSavedCover(saved: Image | null) {
    setSection('cover', saved);
  }

  function showSavedAvatar(saved: Image | null) {
    setSection('avatar', saved);
    setAvatar(saved);
  }
}
