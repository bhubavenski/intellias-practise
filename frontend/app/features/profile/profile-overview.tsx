import { useId, type ReactNode } from 'react';
import type { Profile } from '~/api/generated';
import { ErrorAlert } from '~/components/ui/error-alert';
import { ProfileBio } from './profile-bio';
import { ProfileDetails } from './profile-details';
import { AVATAR_PLACE } from './profile-layout';
import { ProfileStats, type ProfileStat } from './profile-stats';
import type { ProfileState } from './profile.hook';
import { socialLinksToShow } from './social-links';

type ProfileOverviewProps = {
  name: string;
  /** Gives the rest of the overview, once loaded. */
  profileState: ProfileState;
  /** The user's picture, editable on their own profile. */
  avatar: ReactNode;
  /** What the viewer can do about the user, such as follow them. */
  actions?: ReactNode;
  /** Makes the Following number open the list of the users followed, as on the user's own profile. */
  onOpenFollowing?: () => void;
  /** Makes the bio editable, as on the user's own profile, and gets it as the API stored it. */
  onBioSaved?: (bio: string) => void;
};

const COMPACT_NUMBER = new Intl.NumberFormat('en-US', { notation: 'compact' });

/** Who the user is, what they read about, where to reach them, and their numbers. */
export function ProfileOverview({
  name,
  profileState,
  avatar,
  actions,
  onOpenFollowing,
  onBioSaved,
}: ProfileOverviewProps) {
  const headingId = useId();
  const handle = `@${name}`;
  const profile = profileState.status === 'loaded' ? profileState.profile : undefined;
  const interestNames = profile?.interests.map((tag) => tag.name).join(' · ') ?? '';
  const hasInterests = interestNames !== '';
  const email = profile?.email ?? null;
  const socialLinks = profile ? socialLinksToShow(profile.socialLinks) : [];
  const hasDetails = email !== null || socialLinks.length > 0;
  const stats = profile ? statsOf(profile) : undefined;
  const loadError = profileState.status === 'failed' ? profileState.message : undefined;

  return (
    <section aria-labelledby={headingId}>
      <div className="flex flex-wrap">
        <div className={AVATAR_PLACE}>{avatar}</div>
        <div className="mt-3 min-w-0 @xl:mt-0 @xl:pt-3 @xl:pl-4">
          <h1
            id={headingId}
            className="min-w-0 text-2xl leading-8 font-semibold text-black wrap-anywhere @xl:text-3xl @xl:leading-9"
          >
            {name}
          </h1>
          <p className="mt-1 text-base text-neutral-600 wrap-anywhere">{handle}</p>
          {hasInterests && <p className="mt-1 text-sm text-neutral-500">{interestNames}</p>}
        </div>
        {actions && <div className="mt-4 ml-auto @xl:pl-4 @5xl:mt-0 @5xl:pt-3">{actions}</div>}
      </div>

      {profile && <ProfileBio bio={profile.bio} onSaved={onBioSaved} />}

      {hasDetails && (
        <div className="mt-5">
          <ProfileDetails email={email} socialLinks={socialLinks} />
        </div>
      )}
      {loadError && <ErrorAlert className="mt-5">{loadError}</ErrorAlert>}

      {stats && (
        <>
          <hr className="mt-6 border-t border-profile-line @xl:mx-2" />
          <div className="mt-5">
            <ProfileStats stats={stats} />
          </div>
        </>
      )}
    </section>
  );

  function statsOf({ postCount, followerCount, followingCount, likeCount }: Profile): ProfileStat[] {
    return [
      { label: 'Posts', value: COMPACT_NUMBER.format(postCount) },
      { label: 'Followers', value: COMPACT_NUMBER.format(followerCount) },
      { label: 'Following', value: COMPACT_NUMBER.format(followingCount), onOpen: onOpenFollowing },
      { label: 'Likes', value: COMPACT_NUMBER.format(likeCount) },
    ];
  }
}
