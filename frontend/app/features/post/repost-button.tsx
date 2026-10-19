import { ArrowPathRoundedSquareIcon } from '@heroicons/react/24/outline';
import type { RepostState } from './post.hook';

const LABELS: Record<RepostState['status'], string> = {
  idle: 'Repost',
  reposting: 'Reposting…',
  reposted: 'Reposted',
  failed: 'Repost',
};

type RepostButtonProps = { repostState: RepostState; onRepost: () => void };

export function RepostButton({ repostState, onRepost }: RepostButtonProps) {
  const label = LABELS[repostState.status];
  const isDisabled = repostState.status === 'reposting' || repostState.status === 'reposted';
  const errorMessage = repostState.status === 'failed' ? repostState.message : undefined;

  return (
    <div className="flex flex-col items-start gap-1 lg:items-end">
      <button
        type="button"
        onClick={onRepost}
        disabled={isDisabled}
        className="inline-flex items-center gap-2 text-lg text-white/70 transition hover:text-white focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-post-accent disabled:cursor-default disabled:hover:text-white/70"
      >
        <ArrowPathRoundedSquareIcon aria-hidden className="size-5" />
        {label}
      </button>
      {errorMessage && (
        <p role="alert" className="text-sm text-red-300">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
