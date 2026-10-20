import { CheckIcon, PlusIcon } from '@heroicons/react/24/outline';

type FollowButtonProps = { isFollowed: boolean; onSetFollowed: (isFollowed: boolean) => void };

export function FollowButton({ isFollowed, onSetFollowed }: FollowButtonProps) {
  const Icon = isFollowed ? CheckIcon : PlusIcon;
  const label = isFollowed ? 'Following' : 'Follow';
  const colors = isFollowed
    ? 'border border-line bg-white text-ink-950 hover:bg-canvas'
    : 'bg-neutral-900 text-white hover:bg-black';
  const className = `flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${colors}`;

  return (
    <button type="button" onClick={toggleFollow} className={className}>
      <Icon aria-hidden className="size-4 stroke-2" />
      {label}
    </button>
  );

  function toggleFollow() {
    onSetFollowed(!isFollowed);
  }
}
