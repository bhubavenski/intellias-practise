import type { SocialLinks } from '~/api/generated';
import { ErrorAlert } from '~/components/ui/error-alert';
import type { ProfileState } from './profile.hook';
import { SocialLinksSection } from './social-links-section';

type ProfileSectionsProps = {
  profileState: ProfileState;
  /** Makes the sections editable, as on the user's own profile. */
  onSocialLinksSaved?: (links: SocialLinks) => void;
};

export function ProfileSections({ profileState, onSocialLinksSaved }: ProfileSectionsProps) {
  switch (profileState.status) {
    case 'loading':
      return (
        <div className="h-28 animate-pulse rounded-3xl bg-white/70 shadow-card">
          <p className="sr-only">Loading the profile…</p>
        </div>
      );
    case 'failed':
      return <ErrorAlert>{profileState.message}</ErrorAlert>;
    case 'not-found':
      return null;
    case 'loaded':
      return (
        <SocialLinksSection
          links={profileState.profile.socialLinks}
          onSaved={onSocialLinksSaved}
        />
      );
    default: {
      const unhandled: never = profileState;
      throw new Error('Unhandled profile state', { cause: unhandled });
    }
  }
}
