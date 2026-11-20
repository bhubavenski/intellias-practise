import { Link } from 'react-router';
import type { FollowedUser } from '~/api/generated';
import { Avatar } from '~/components/avatar';
import { Button } from '~/components/ui/button';
import { imageUrl } from '~/features/image/image.data';
import { useFollowUser } from './follow-user.hook';

type FollowingRowProps = {
  followedUser: FollowedUser;
  isFollowed: boolean;
  onShowFollowed: (userId: number, isFollowed: boolean) => void;
};

/** A user the signed-in user follows, with a button to unfollow them, and to follow them again. */
export function FollowingRow({ followedUser, isFollowed, onShowFollowed }: FollowingRowProps) {
  const { user, avatar } = followedUser;
  const { setFollowed } = useFollowUser(user.id, onShowFollowed);
  const profilePath = `/users/${user.id}`;
  const avatarUrl = avatar ? imageUrl(avatar.id) : undefined;
  const buttonLabel = isFollowed ? 'Unfollow' : 'Follow';
  const buttonName = `${buttonLabel} ${user.name}`;

  return (
    <li className="flex items-center gap-3 py-3">
      <Avatar url={avatarUrl} className="size-10" />
      <Link
        to={profilePath}
        className="min-w-0 flex-1 truncate text-base font-medium text-black hover:underline"
      >
        {user.name}
      </Link>
      <Button variant="secondary" aria-label={buttonName} onClick={toggleFollowed}>
        {buttonLabel}
      </Button>
    </li>
  );

  function toggleFollowed() {
    setFollowed(!isFollowed);
  }
}
