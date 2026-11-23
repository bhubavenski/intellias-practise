import { Link } from 'react-router';
import { Avatar } from '~/components/avatar';
import type { BookReview } from '~/api/generated';
import { imageUrl } from '~/features/image/image.data';
import { DETAIL_SCALES } from './review-scales';
import { StarRating } from './star-rating';

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
});

type ReviewCardProps = { review: BookReview };

export function ReviewCard({ review }: ReviewCardProps) {
  const { reviewer, scores, text, createdAt } = review;
  const reviewerPath = `/users/${reviewer.id}`;
  const avatarUrl = reviewer.avatar ? imageUrl(reviewer.avatar.id) : undefined;
  const reviewedOn = DATE_FORMAT.format(new Date(createdAt));
  const scaleScores = listScaleScores();
  const hasText = text !== '';

  return (
    <article className="flex gap-6">
      <Avatar url={avatarUrl} className="size-14" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link to={reviewerPath} className="text-xl font-semibold hover:underline">
            {reviewer.name}
          </Link>
          <StarRating score={scores.overall} />
          <time dateTime={createdAt} className="text-sm text-book-muted">
            {reviewedOn}
          </time>
        </div>
        {hasText && <p className="mt-3 leading-relaxed wrap-anywhere italic">{text}</p>}
        {scaleScores.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2 text-sm">
            {scaleScores.map((scaleScore) => (
              <li key={scaleScore.key} className="rounded-full bg-book-circle px-3 py-1">
                {scaleScore.name} <span className="font-semibold">{scaleScore.score}/5</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );

  function listScaleScores() {
    return DETAIL_SCALES.flatMap((scale) => {
      const score = scores[scale.key];
      return score === null ? [] : [{ key: scale.key, name: scale.name, score }];
    });
  }
}
