import { FollowButton } from '~/features/profile/follow-button';
import { useFollowUser } from '~/features/profile/follow-user.hook';
import { useShowReaderFollowed } from './readers.hook';

type ReaderFollowButtonProps = { userId: number; isFollowed: boolean };

/** Follows a reader of the list: it shows at once in every list, and goes back if the API refuses. */
export function ReaderFollowButton({ userId, isFollowed }: ReaderFollowButtonProps) {
  const showFollowed = useShowReaderFollowed();
  const { setFollowed } = useFollowUser(userId, showFollowed);

  return <FollowButton isFollowed={isFollowed} onSetFollowed={setFollowed} />;
}
