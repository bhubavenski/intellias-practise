import { useState } from 'react';
import type { BookReview, BookReviewDraft } from '~/api/generated';
import { usePrefillForms } from '~/prefill-forms';
import { SAMPLE_REVIEW } from '~/sample-form-values';
import { REVIEW_SCALES, SCORES, type ReviewScaleKey, type Score } from './review-scales';

type DraftScores = Partial<Record<ReviewScaleKey, Score>>;

/** A review as its reviewer fills it in, starting from their saved review when they have one. */
export function useReviewForm(savedReview: BookReview | null) {
  const prefillForms = usePrefillForms();
  const sampleReview = prefillForms ? SAMPLE_REVIEW : null;
  const startingReview = savedReview ?? sampleReview;
  const [scores, setScores] = useState<DraftScores>(() => scoresOf(startingReview));
  const [text, setText] = useState(startingReview?.text ?? '');
  const canSubmit = scores.overall !== undefined;

  return { scores, text, canSubmit, setScore, setText, toDraft };

  function setScore(scale: ReviewScaleKey, score: Score) {
    setScores((current) => ({ ...current, [scale]: score }));
  }

  /** `undefined` until the overall score is chosen. The scales left out are sent as null. */
  function toDraft(): BookReviewDraft | undefined {
    const { overall } = scores;
    if (overall === undefined) return undefined;
    return {
      scores: {
        overall,
        difficulty: scores.difficulty ?? null,
        depth: scores.depth ?? null,
        relevance: scores.relevance ?? null,
        applicability: scores.applicability ?? null,
        timeliness: scores.timeliness ?? null,
      },
      text,
    };
  }
}

function scoresOf(review: Pick<BookReview, 'scores'> | null): DraftScores {
  const scores: DraftScores = {};
  if (review === null) return scores;

  for (const { key } of REVIEW_SCALES) {
    const score = SCORES.find((candidate) => candidate === review.scores[key]);
    if (score !== undefined) scores[key] = score;
  }
  return scores;
}
