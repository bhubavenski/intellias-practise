import type { RatingSummary } from '~/api/generated';
import { Spinner } from '~/components/ui/spinner';
import type { ReviewList } from './book-page.hook';
import { FewReviewsWarning } from './few-reviews-warning';
import { RatingSummaryList } from './rating-summary-list';
import { ReviewCard } from './review-card';
import { ENOUGH_REVIEWS } from './review-scales';

/** The averages of the scales, then the reviews, the newest first, a page at a time. */
export function BookReviews({ summary, reviewList }: BookReviewsProps) {
  const { status, reviews, hasMore, isLoadingMore, loadMore } = reviewList;
  const hasReviews = reviews.length > 0;
  const isEmpty = status === 'loaded' && !hasReviews;
  const moreLabel = isLoadingMore ? 'Loading…' : 'Show more reviews';
  // Every review has an overall score, so its count is the number of reviews.
  const reviewCount = summary.overall.count;
  const hasFewReviews = reviewCount > 0 && reviewCount < ENOUGH_REVIEWS;

  return (
    <section aria-labelledby="book-reviews-heading">
      <h2 id="book-reviews-heading" className="text-xl font-semibold">
        Reviews
      </h2>
      {hasFewReviews && (
        <div className="mt-6">
          <FewReviewsWarning reviewCount={reviewCount} />
        </div>
      )}
      <div className="mt-6">
        <RatingSummaryList summary={summary} />
      </div>
      {status === 'loading' && <Spinner className="mt-14">Loading the reviews…</Spinner>}
      {isEmpty && <p className="mt-14 text-book-muted">No reviews yet. Be the first to write one.</p>}
      {hasReviews && (
        <ul className="mt-14 grid gap-12">
          {reviews.map((review) => (
            <li key={review.id}>
              <ReviewCard review={review} />
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <button
          type="button"
          onClick={loadMore}
          disabled={isLoadingMore}
          className="mt-12 h-12 cursor-pointer rounded-full border-2 border-book-ink px-7 font-medium transition hover:bg-book-circle disabled:cursor-not-allowed disabled:opacity-40"
        >
          {moreLabel}
        </button>
      )}
    </section>
  );
}

type BookReviewsProps = { summary: RatingSummary; reviewList: ReviewList };
