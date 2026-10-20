import type { ChangeEvent } from 'react';
import { SCORES, type ReviewScale, type ReviewScaleKey, type Score } from './review-scales';

type ScaleFieldProps = {
  scale: ReviewScale;
  value: Score | undefined;
  onChange: (scale: ReviewScaleKey, score: Score) => void;
};

/** The scores 1 to 5 of one scale, as radios between the names of its two ends. */
export function ScaleField({ scale, value, onChange }: ScaleFieldProps) {
  const isRequired = scale.key === 'overall';
  const legend = isRequired ? `${scale.name} (required)` : scale.name;

  return (
    <fieldset>
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-2 flex items-center gap-3 text-xs text-book-muted">
        <span className="hidden w-24 text-right sm:block">{scale.low}</span>
        <div className="flex gap-1.5">
          {SCORES.map((score) => (
            <label key={score} className={scoreClassName(score)}>
              <input
                type="radio"
                name={scale.key}
                value={score}
                checked={value === score}
                onChange={selectScore}
                className="sr-only"
              />
              {score}
            </label>
          ))}
        </div>
        <span className="hidden w-24 sm:block">{scale.high}</span>
      </div>
    </fieldset>
  );

  function selectScore(event: ChangeEvent<HTMLInputElement>) {
    const score = SCORES.find((candidate) => String(candidate) === event.target.value);
    if (score !== undefined) onChange(scale.key, score);
  }

  function scoreClassName(score: Score) {
    const colors =
      value === score
        ? 'bg-book-ink text-white'
        : 'bg-book-circle text-book-ink hover:brightness-95';
    return `grid size-10 cursor-pointer place-items-center rounded-full text-sm font-semibold transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-book-ink ${colors}`;
  }
}
