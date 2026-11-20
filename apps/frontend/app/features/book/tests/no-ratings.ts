import type { RatingSummary, ScaleSummary } from '~/api/generated';

const UNRATED: ScaleSummary = { average: null, count: 0 };

/** The reviews' summary of a book that nobody has rated. */
export const NO_RATINGS: RatingSummary = {
  overall: UNRATED,
  difficulty: UNRATED,
  depth: UNRATED,
  relevance: UNRATED,
  applicability: UNRATED,
  timeliness: UNRATED,
};
