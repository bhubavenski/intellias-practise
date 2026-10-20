import { useState } from 'react';
import type { ReviewScaleKey, Score } from './review-scales';

type DraftScores = Partial<Record<ReviewScaleKey, Score>>;

export function useReviewForm() {
  const [scores, setScores] = useState<DraftScores>({});
  const [text, setText] = useState('');
  const canSubmit = scores.overall !== undefined;

  return { scores, text, canSubmit, setScore, setText };

  function setScore(scale: ReviewScaleKey, score: Score) {
    setScores((current) => ({ ...current, [scale]: score }));
  }
}
