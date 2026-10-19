import { CheckBadgeIcon } from '@heroicons/react/24/solid';
import { useId } from 'react';
import type { Image } from '~/api/generated';
import { ErrorAlert } from '~/components/ui/error-alert';
import { ProfileActions } from './profile-actions';
import { ProfileAvatar } from './profile-avatar';
import { ProfileDetails } from './profile-details';
import { AVATAR_PLACE } from './profile-layout';
import { PROFILE_PLACEHOLDERS } from './profile-placeholders';
import { ProfileStats } from './profile-stats';
import type { ProfileState } from './profile.hook';
import { SocialLinkButtons } from './social-link-buttons';
import { socialLinksToShow } from './social-links';

type ProfileOverviewProps = {
  name: string;
  /** Gives the interests and the social links, once loaded. */
  profileState: ProfileState;
  onAvatarSaved: (avatar: Image | null) => void;
};

/** Who the user is, what they read about, where else to find them, and their numbers. */
export function ProfileOverview({ name, profileState, onAvatarSaved }: ProfileOverviewProps) {
  const headingId = useId();
  const handle = `@${name}`;
  const profile =
    profileState.status === 'loaded' ? profileState.profile : undefined;
  const interestNames =
    profile?.interests.map((tag) => tag.name).join(' · ') ?? '';
  const hasInterests = interestNames !== '';
  const socialLinks = profile ? socialLinksToShow(profile.socialLinks) : [];
  const hasSocialLinks = socialLinks.length > 0;
  const avatar = profile?.avatar;
  const loadError =
    profileState.status === 'failed' ? profileState.message : undefined;

  return (
    <section aria-labelledby={headingId}>
      <div className="flex flex-wrap">
        <div className={AVATAR_PLACE}>
          <ProfileAvatar avatar={avatar} onSaved={onAvatarSaved} />
        </div>
        <div className="mt-3 min-w-0 @xl:mt-0 @xl:pt-3 @xl:pl-4">
          <div className="flex items-center gap-2">
            <h1
              id={headingId}
              className="min-w-0 text-2xl leading-8 font-semibold text-black wrap-anywhere @xl:text-3xl @xl:leading-9"
            >
              {name}
            </h1>
            <CheckBadgeIcon
              title="Verified"
              className="size-6 shrink-0 text-profile-verified @xl:size-7"
            />
          </div>
          <p className="mt-1 text-base text-neutral-600 wrap-anywhere">
            {handle}
          </p>
          {hasInterests && (
            <p className="mt-1 text-sm text-neutral-500">{interestNames}</p>
          )}
        </div>
        <div className="mt-4 ml-auto @xl:col-start-2 @xl:pl-4 @5xl:col-start-3 @5xl:row-start-1 @5xl:mt-0 @5xl:pt-3 @5xl:pl-6">
          <ProfileActions />
        </div>
      </div>

      <p className="mt-5 max-w-2xl text-base leading-7 text-neutral-900">
        {PROFILE_PLACEHOLDERS.bio}
      </p>

      <div className="mt-5">
        <ProfileDetails
          location={PROFILE_PLACEHOLDERS.location}
          availability={PROFILE_PLACEHOLDERS.availability}
          website={PROFILE_PLACEHOLDERS.website}
        >
          {hasSocialLinks && <SocialLinkButtons links={socialLinks} />}
        </ProfileDetails>
      </div>
      {loadError && <ErrorAlert className="mt-5">{loadError}</ErrorAlert>}

      <hr className="mt-6 border-t border-profile-line @xl:mx-2" />

      <div className="mt-5">
        <ProfileStats stats={PROFILE_PLACEHOLDERS.stats} />
      </div>
    </section>
  );
}
