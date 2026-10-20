/** Every scale goes from 1 to 5; `low` and `high` name its two ends. */
export const REVIEW_SCALES = [
  { key: 'overall', name: 'Overall', low: 'Not worth it', high: 'Must read' },
  { key: 'difficulty', name: 'Difficulty', low: 'Easy', high: 'Very hard' },
  { key: 'depth', name: 'Depth', low: 'Overview', high: 'Exhaustive' },
  { key: 'relevance', name: 'Relevance', low: 'Unfocused', high: 'On topic' },
  { key: 'applicability', name: 'Practical value', low: 'Theoretical', high: 'Directly usable' },
  { key: 'timeliness', name: 'Timeliness', low: 'Outdated', high: 'Up to date' },
] as const;

export const SCORES = [1, 2, 3, 4, 5] as const;

export type ReviewScale = (typeof REVIEW_SCALES)[number];

export type ReviewScaleKey = ReviewScale['key'];

export type Score = (typeof SCORES)[number];

/** The scales other than the overall score, which is shown apart as stars. */
export const DETAIL_SCALES = REVIEW_SCALES.filter((scale) => scale.key !== 'overall');
