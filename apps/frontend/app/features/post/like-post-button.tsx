import { HeartIcon } from '@heroicons/react/24/outline';
import { HeartIcon as LikedHeartIcon } from '@heroicons/react/24/solid';

export function LikePostButton({ likeCount, likedByMe, onSetLiked }: LikePostButtonProps) {
  const Icon = likedByMe ? LikedHeartIcon : HeartIcon;
  const iconClassName = `size-5 ${likedByMe ? 'text-post-accent' : ''}`;

  return (
    <button
      type="button"
      aria-label="Like"
      aria-pressed={likedByMe}
      onClick={toggleLike}
      className="inline-flex cursor-pointer items-center gap-2 text-lg text-white/70 transition hover:text-white focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-post-accent"
    >
      <Icon aria-hidden className={iconClassName} />
      {likeCount}
    </button>
  );

  function toggleLike() {
    onSetLiked(!likedByMe);
  }
}

type LikePostButtonProps = {
  likeCount: number;
  likedByMe: boolean;
  onSetLiked: (isLiked: boolean) => void;
};
