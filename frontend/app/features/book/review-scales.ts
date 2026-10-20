import type { User } from '~/api/generated';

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

/** Only the overall score is required. */
export type ReviewScores = { overall: Score } & Partial<Record<ReviewScaleKey, Score>>;

export type BookReview = {
  id: number;
  reviewer: User;
  scores: ReviewScores;
  text: string;
  createdAt: string;
};

export type ScaleSummary = { average: number | null; count: number };

export type RatingSummary = Record<ReviewScaleKey, ScaleSummary>;

const UNRATED: ScaleSummary = { average: null, count: 0 };

/** The summary of a book that nobody has rated. */
export const NO_RATINGS: RatingSummary = {
  overall: UNRATED,
  difficulty: UNRATED,
  depth: UNRATED,
  relevance: UNRATED,
  applicability: UNRATED,
  timeliness: UNRATED,
};

/** The scales other than the overall score, which is shown apart as stars. */
export const DETAIL_SCALES = REVIEW_SCALES.filter((scale) => scale.key !== 'overall');
