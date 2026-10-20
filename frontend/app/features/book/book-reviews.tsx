import { RatingSummaryList } from './rating-summary-list';
import { ReviewCard } from './review-card';
import type { BookReview, RatingSummary } from './review-scales';

type BookReviewsProps = { summary: RatingSummary; reviews: BookReview[] };

export function BookReviews({ summary, reviews }: BookReviewsProps) {
  const hasReviews = reviews.length > 0;

  return (
    <section aria-labelledby="book-reviews-heading">
      <h2 id="book-reviews-heading" className="text-xl font-semibold">
        Reviews
      </h2>
      <div className="mt-6">
        <RatingSummaryList summary={summary} />
      </div>
      {hasReviews && (
        <ul className="mt-14 grid gap-12">
          {reviews.map((review) => (
            <li key={review.id}>
              <ReviewCard review={review} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
