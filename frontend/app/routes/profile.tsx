import { Navigate } from 'react-router';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { LogOutButton } from '~/features/auth/log-out-button';
import { DeleteAccountForm } from '~/features/profile/delete-account-form';
import { ProfileCard } from '~/features/profile/profile-card';
import { useProfile } from '~/features/profile/profile.hook';
import { ProfileSections } from '~/features/profile/profile-sections';
import type { Route } from './+types/profile';

export const meta: Route.MetaFunction = () => [{ title: 'Your profile · Library Community' }];

export default function Profile() {
  const { status, user } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();
  const { profileState, setSocialLinks } = useProfile(user?.id);
  const isLoading = status === 'loading';

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-white font-display text-ink-950">
      <Navbar />
      <main
        aria-busy={isLoading}
        className="mx-2 mb-2 min-h-[calc(100svh-4.75rem)] rounded-[2rem] border border-line bg-dots px-4 py-12 sm:mx-3 sm:mb-3 sm:py-16"
      >
        <div className="mx-auto flex max-w-xl flex-col gap-6">
          {user && (
            <>
              <ProfileCard name={user.name} caption="Signed in as">
                <LogOutButton alertClassName="left-0 sm:right-0 sm:left-auto" />
              </ProfileCard>
              <ProfileSections profileState={profileState} onSocialLinksSaved={setSocialLinks} />
              <DeleteAccountForm />
            </>
          )}
          {isLoading && (
            <div className="h-44 animate-pulse rounded-3xl bg-white/70 shadow-card sm:h-36">
              <p className="sr-only">Loading your profile…</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
