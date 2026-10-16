import { Navigate } from 'react-router';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { ProfileBanner } from '~/features/profile/profile-banner';
import { ProfileOverview } from '~/features/profile/profile-overview';
import { ProfileTabs } from '~/features/profile/profile-tabs';
import { useProfile } from '~/features/profile/profile.hook';
import type { Route } from './+types/profile';

export const meta: Route.MetaFunction = () => [{ title: 'Your profile · Library Community' }];

export default function Profile() {
  const { status, user } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();
  const { profileState, setSection } = useProfile(user?.id);
  const isLoading = status === 'loading';

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-white font-display text-ink-950">
      <Navbar />
      <main aria-busy={isLoading} className="font-sans">
        <ProfileBanner />
        <div className="grid gap-10 px-4 pb-16 sm:px-6 lg:grid-cols-[20rem_1fr] lg:gap-8 lg:pr-6 lg:pl-20">
          <div className="-mt-[57px]">
            {user && <ProfileOverview name={user.name} profileState={profileState} />}
            {isLoading && (
              <div className="flex animate-pulse flex-col gap-5">
                <div className="size-26 rounded-full bg-gray-100 ring-4 ring-white" />
                <div className="h-60 rounded-[10px] bg-gray-100" />
                <p className="sr-only">Loading your profile…</p>
              </div>
            )}
          </div>
          <div className="lg:pt-[68px]">
            {user && <ProfileTabs profileState={profileState} onSaved={setSection} />}
          </div>
        </div>
      </main>
    </div>
  );
}
