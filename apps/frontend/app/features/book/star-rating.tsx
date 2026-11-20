import { StarIcon } from '@heroicons/react/24/solid';
import { SCORES } from './review-scales';

type StarRatingProps = { score: number; className?: string };

/** `score` is rounded to whole stars. */
export function StarRating({ score, className = '' }: StarRatingProps) {
  const filledStars = Math.round(score);
  const label = `${filledStars} out of 5 stars`;
  const rowClassName = `flex gap-0.5 ${className}`;

  return (
    <span role="img" aria-label={label} className={rowClassName}>
      {SCORES.map((star) => (
        <StarIcon key={star} className={starClassName(star)} />
      ))}
    </span>
  );

  function starClassName(star: number) {
    const color = star <= filledStars ? 'text-book-star' : 'text-book-line';
    return `size-[1em] ${color}`;
  }
}
