import type { RatingSummary } from '~/api/generated';
import { DETAIL_SCALES, levelForAverage, type DetailScale } from './review-scales';
import { ScaleLevelsInfo } from './scale-levels-info';

/**
 * The average of every scale but the overall score, on a bar from its low end to its high end,
 * with what the average's level says about the book.
 */
export function RatingSummaryList({ summary }: RatingSummaryProps) {
  const rows = DETAIL_SCALES.map((scale) => toRow(scale));

  return (
    <ul className="grid gap-6">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-semibold">{row.name}</span>
            <span className="text-sm text-book-muted">
              <span className="text-base font-semibold text-book-ink">{row.averageText}</span>
              {row.countText}
            </span>
          </div>
          <div aria-hidden className="mt-2 h-1.5 rounded-full bg-book-line">
            <div className="h-full rounded-full bg-book-ink" style={row.fillStyle} />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-book-muted">
            <span>{row.low}</span>
            <span>{row.high}</span>
          </div>
          {row.level && (
            <div className="mt-2 flex items-center gap-1 text-sm">
              {row.level.verdict}
              <ScaleLevelsInfo scaleName={row.name} levels={row.levels} currentLevel={row.level} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  function toRow(scale: DetailScale) {
    const { average, count } = summary[scale.key];
    const averageText = average === null ? 'No scores yet' : average.toFixed(1);
    const countText = count === 0 ? '' : ` (${count})`;
    const fill = average === null ? 0 : ((average - 1) / 4) * 100;
    const fillStyle = { width: `${fill}%` };
    const level = average === null ? null : levelForAverage(scale.levels, average);

    return { ...scale, averageText, countText, fillStyle, level };
  }
}

type RatingSummaryProps = { summary: RatingSummary };
