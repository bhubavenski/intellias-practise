import { CheckBadgeIcon } from '@heroicons/react/24/solid';
import { useId } from 'react';
import { ErrorAlert } from '~/components/ui/error-alert';
import { ProfileAvatar } from './profile-avatar';
import { ProfileStats, type ProfileStat } from './profile-stats';
import type { ProfileState } from './profile.hook';
import { SocialLinkChips } from './social-link-chips';
import { socialLinksToShow } from './social-links';

type ProfileOverviewProps = {
  name: string;
  /** Gives the interests and the social links, once loaded. */
  profileState: ProfileState;
};

const PLACEHOLDER_BIO = 'A reader who shares notes and opinions on the books they read.';

const PLACEHOLDER_STATS: ProfileStat[] = [
  { label: 'Posts', value: '562' },
  { label: 'Following', value: '311' },
  { label: 'Followers', value: '92K' },
  { label: 'Total Views', value: '3.8M' },
];

/** Who the user is, what they read about, and where else to find them. */
export function ProfileOverview({ name, profileState }: ProfileOverviewProps) {
  const headingId = useId();
  const handle = `@${name}`;
  const profile = profileState.status === 'loaded' ? profileState.profile : undefined;
  const interestNames = profile?.interests.map((tag) => tag.name).join(' · ') ?? '';
  const hasInterests = interestNames !== '';
  const socialLinks = profile ? socialLinksToShow(profile.socialLinks) : [];
  const hasSocialLinks = socialLinks.length > 0;
  const loadError = profileState.status === 'failed' ? profileState.message : undefined;

  return (
    <section aria-labelledby={headingId}>
      <ProfileAvatar />

      <div className="mt-5">
        <div className="flex items-center gap-2">
          <h1
            id={headingId}
            className="text-[27px] leading-8 font-semibold tracking-[-0.02em] text-gray-900 wrap-anywhere"
          >
            {name}
          </h1>
          <CheckBadgeIcon title="Verified" className="size-[18px] shrink-0 text-blue-500" />
        </div>
        <p className="text-[15px] leading-5 text-gray-500 wrap-anywhere">{handle}</p>
        {hasInterests && <p className="mt-1 text-sm leading-5 text-gray-500">{interestNames}</p>}
      </div>

      <p className="mt-3 text-sm leading-[19px] text-gray-700">{PLACEHOLDER_BIO}</p>

      <div className="mt-5">
        <ProfileStats stats={PLACEHOLDER_STATS} />
      </div>

      {hasSocialLinks && (
        <div className="mt-3.5">
          <SocialLinkChips links={socialLinks} />
        </div>
      )}
      {loadError && <ErrorAlert className="mt-5">{loadError}</ErrorAlert>}
    </section>
  );
}
