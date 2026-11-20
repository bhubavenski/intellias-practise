import { UserIcon } from '@heroicons/react/24/outline';
import { EmptyState } from '~/components/ui/empty-state';
import { FollowedAuthorsSection } from './followed-authors-section';
import { InterestsSection } from './interests-section';
import type { ProfileState } from './profile.hook';

type ProfileAboutProps = { profileState: ProfileState };

/** What the user reads about, and the authors they follow. */
export function ProfileAbout({ profileState }: ProfileAboutProps) {
  const profile = profileState.status === 'loaded' ? profileState.profile : undefined;
  const interests = profile?.interests ?? [];
  const authors = profile?.followedAuthors ?? [];
  const isLoading = profileState.status === 'loading';
  const isEmpty = profile !== undefined && interests.length === 0 && authors.length === 0;

  return (
    <div aria-busy={isLoading} className="flex flex-col gap-10 pt-4">
      {isEmpty && (
        <EmptyState icon={<UserIcon />} title="Nothing here yet">
          The interests and the followed authors will show here.
        </EmptyState>
      )}
      <InterestsSection interests={interests} />
      <FollowedAuthorsSection authors={authors} />
    </div>
  );
}
