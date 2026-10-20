import type { ScaleSummary } from './review-scales';
import { StarRating } from './star-rating';

type BookIntroProps = {
  title: string;
  authorNames: string[];
  overall: ScaleSummary;
};

export function BookIntro({ title, authorNames, overall }: BookIntroProps) {
  const authors = authorNames.join(', ');
  const average = overall.average;
  const averageText = average === null ? undefined : average.toFixed(1);
  const reviewCountText = formatReviewCount(overall.count);

  return (
    <div>
      <h1 className="font-book-title text-5xl leading-[1.1] wrap-anywhere sm:text-6xl lg:text-7xl">
        {title}
      </h1>
      <p className="mt-6 text-xl font-semibold lg:mt-10 lg:text-2xl">{authors}</p>
      <p className="mt-5 flex items-center gap-3 text-lg text-book-muted italic">
        {average !== null && <StarRating score={average} className="text-xl" />}
        {averageText && <span className="font-semibold text-book-ink not-italic">{averageText}</span>}
        <span>{reviewCountText}</span>
      </p>
    </div>
  );

  function formatReviewCount(count: number) {
    if (count === 0) return 'No reviews yet';
    if (count === 1) return '1 review';
    return `${count} reviews`;
  }
}
