import { useId, type ChangeEvent, type MouseEvent } from 'react';
import { SCORES, type ReviewScale, type ReviewScaleKey, type Score } from './review-scales';

const MIDDLE_SCORE: Score = 3;

const THUMB_RADIUS = '0.625rem';

const SLIDER_CLASS = [
  'mt-4 block h-1.5 w-full cursor-pointer appearance-none rounded-full',
  'focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-book-ink',
  '[&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-book-ink',
  '[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-book-ink [&::-moz-range-track]:bg-transparent',
].join(' ');

const RATED_THUMB_CLASS = '[&::-webkit-slider-thumb]:bg-book-ink [&::-moz-range-thumb]:bg-book-ink';

const UNRATED_THUMB_CLASS = '[&::-webkit-slider-thumb]:bg-white [&::-moz-range-thumb]:bg-white';

type ScaleFieldProps = {
  scale: ReviewScale;
  value: Score | undefined;
  onChange: (scale: ReviewScaleKey, score: Score) => void;
};

/**
 * A slider over the scores 1 to 5 of one scale, with what the chosen score means. Until it's moved
 * or clicked, it gives no score and its thumb is hollow.
 */
export function ScaleField({ scale, value, onChange }: ScaleFieldProps) {
  const sliderId = useId();
  const descriptionId = useId();
  const isRequired = scale.key === 'overall';
  const label = isRequired ? `${scale.name} (required)` : scale.name;
  const isRated = value !== undefined;
  const level = isRated ? scale.levels[value - 1] : undefined;
  const levelName = level?.name ?? 'Not rated';
  const levelDescription = level?.description ?? 'Move the slider to give a score.';
  const sliderValue = value ?? MIDDLE_SCORE;
  const thumbClass = isRated ? RATED_THUMB_CLASS : UNRATED_THUMB_CLASS;
  const sliderClassName = `${SLIDER_CLASS} ${thumbClass}`;
  const levelNameClassName = isRated
    ? 'text-sm font-semibold text-book-ink'
    : 'text-sm text-book-muted';
  const trackStyle = { background: trackBackground() };

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={sliderId} className="font-semibold">
          {label}
        </label>
        <span className={levelNameClassName}>{levelName}</span>
      </div>
      <input
        id={sliderId}
        type="range"
        min={1}
        max={5}
        step={1}
        value={sliderValue}
        aria-valuetext={levelName}
        aria-describedby={descriptionId}
        onChange={rate}
        onClick={rate}
        className={sliderClassName}
        style={trackStyle}
      />
      <div aria-hidden className="mt-1.5 flex justify-between px-2">
        {SCORES.map((score) => (
          <span key={score} className="size-1 rounded-full bg-book-line" />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-book-muted">
        <span>{scale.low}</span>
        <span>{scale.high}</span>
      </div>
      <p id={descriptionId} className="mt-1.5 text-sm text-book-muted">
        {levelDescription}
      </p>
    </div>
  );

  /** A click lands here too, so that clicking an untouched thumb, which moves nothing, also rates. */
  function rate(event: ChangeEvent<HTMLInputElement> | MouseEvent<HTMLInputElement>) {
    const { value: position } = event.currentTarget;
    const score = SCORES.find((candidate) => String(candidate) === position);
    if (score !== undefined) onChange(scale.key, score);
  }

  /** Ink up to the thumb's center, which travels between one thumb radius from each end. */
  function trackBackground() {
    if (value === undefined) return 'var(--color-book-line)';

    const filledShare = (value - 1) / 4;
    const fillEnd = `calc(${THUMB_RADIUS} + (100% - 2 * ${THUMB_RADIUS}) * ${filledShare})`;
    return `linear-gradient(to right, var(--color-book-ink) ${fillEnd}, var(--color-book-line) ${fillEnd})`;
  }
}
