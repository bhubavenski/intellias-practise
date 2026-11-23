import { ExclamationCircleIcon } from '@heroicons/react/24/outline';
import { ENOUGH_REVIEWS } from './review-scales';

export function FewReviewsWarning({ reviewCount }: FewReviewsWarningProps) {
  const reviewers = reviewCount === 1 ? '1 reader has' : `${reviewCount} readers have`;
  const message = `Only ${reviewers} reviewed this book, so the averages below are a first impression. Until it has ${ENOUGH_REVIEWS} reviews, a single new one can move a scale to another level.`;

  return (
    <p className="flex items-start gap-2 rounded-xl border border-notice-warning-border bg-notice-warning-bg px-3 py-2.5 text-sm text-book-ink">
      <ExclamationCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-notice-warning" />
      {message}
    </p>
  );
}

type FewReviewsWarningProps = { reviewCount: number };
