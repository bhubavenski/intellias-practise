import { HeartIcon } from '@heroicons/react/24/outline';
import { HeartIcon as LikedHeartIcon } from '@heroicons/react/24/solid';

type FeedLikeButtonProps = {
  likeCount: number;
  likedByMe: boolean;
  onSetLiked: (isLiked: boolean) => void;
};

/** The like of a feed's card, above the card's link to the post. */
export function FeedLikeButton({ likeCount, likedByMe, onSetLiked }: FeedLikeButtonProps) {
  const Icon = likedByMe ? LikedHeartIcon : HeartIcon;
  const iconClassName = `size-5 ${likedByMe ? 'text-red-500' : ''}`;

  return (
    <button
      type="button"
      aria-label="Like"
      aria-pressed={likedByMe}
      onClick={toggleLike}
      className="relative z-10 inline-flex cursor-pointer items-center gap-1.5 transition hover:text-neutral-900 focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900"
    >
      <Icon aria-hidden className={iconClassName} />
      {likeCount}
    </button>
  );

  function toggleLike() {
    onSetLiked(!likedByMe);
  }
}
