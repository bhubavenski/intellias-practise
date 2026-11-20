import { ArrowUpRightIcon, PencilSquareIcon } from '@heroicons/react/24/outline';
import { CircleButtonLink } from '~/components/ui/circle-button';

type BookActionsProps = { openLibraryKey: string; hasReview: boolean; onLeaveReview: () => void };

export function BookActions({ openLibraryKey, hasReview, onLeaveReview }: BookActionsProps) {
  const newPostPath = `/posts/new?book=${openLibraryKey}`;
  const reviewLabel = hasReview ? 'Edit your review' : 'Leave a review';

  return (
    <div className="flex items-center justify-between gap-4">
      <button
        type="button"
        onClick={onLeaveReview}
        className="inline-flex h-14 cursor-pointer items-center gap-2.5 rounded-full bg-book-ink px-8 text-lg text-white transition hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-book-ink"
      >
        {reviewLabel}
        <ArrowUpRightIcon className="size-5" />
      </button>
      <CircleButtonLink label="Create a post" to={newPostPath} variant="paper">
        <PencilSquareIcon className="size-6" />
      </CircleButtonLink>
    </div>
  );
}
