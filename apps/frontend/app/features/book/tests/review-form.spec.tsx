import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { BookReview } from '~/api/generated';
import { ReviewForm } from '../review-form';

afterEach(cleanup);

const savedReviewWithDifficultyTwo: BookReview = {
  id: 20,
  reviewer: { id: 120, name: 'ivan', avatar: null },
  scores: {
    overall: 4,
    difficulty: 2,
    depth: null,
    relevance: null,
    applicability: null,
    timeliness: null,
  },
  text: '',
  createdAt: '2026-10-12T09:30:00.000Z',
  updatedAt: '2026-10-12T09:30:00.000Z',
};

function renderReviewForm(savedReview: BookReview | null = null) {
  const onSubmit = vi.fn();
  render(
    <ReviewForm
      savedReview={savedReview}
      isSaving={false}
      onCancel={() => {}}
      onSubmit={onSubmit}
      onDelete={() => {}}
    />
  );
  return { onSubmit };
}

function moveSlider(name: string, score: number) {
  fireEvent.change(screen.getByRole('slider', { name }), { target: { value: String(score) } });
}

describe('ReviewForm', () => {
  describe('score sliders', () => {
    test.each([
      { score: 1, level: 'Beginner', description: 'No knowledge of the topic is needed.' },
      {
        score: 4,
        level: 'Advanced',
        description: 'Expects solid experience and takes on the hard parts of the topic.',
      },
      {
        score: 5,
        level: 'Professional',
        description: 'Written for people who work in the field every day.',
      },
    ])(
      'names and describes the level $level for a Difficulty score of $score',
      ({ score, level, description }) => {
        renderReviewForm();

        moveSlider('Difficulty', score);

        const difficulty = screen.getByRole('slider', { name: 'Difficulty' });
        const descriptionId = difficulty.getAttribute('aria-describedby') ?? '';
        expect(difficulty.getAttribute('aria-valuetext')).toBe(level);
        screen.getByText(level);
        expect(document.getElementById(descriptionId)?.textContent).toBe(description);
      }
    );

    test('shows every slider as Not rated before it is moved', () => {
      renderReviewForm();

      expect(screen.getAllByText('Not rated')).toHaveLength(6);
      for (const slider of screen.getAllByRole('slider')) {
        expect(slider.getAttribute('aria-valuetext')).toBe('Not rated');
      }
    });

    test('rates the middle score when the untouched thumb is clicked without moving it', async () => {
      renderReviewForm();

      await userEvent.click(screen.getByRole('slider', { name: 'Difficulty' }));

      screen.getByText('Intermediate');
    });

    test("starts from the saved review's scores", () => {
      renderReviewForm(savedReviewWithDifficultyTwo);

      expect(screen.getByRole('slider', { name: 'Difficulty' })).toHaveProperty('value', '2');
      screen.getByText('Elementary');
      expect(screen.getAllByText('Not rated')).toHaveLength(4);
    });
  });

  describe('submitting', () => {
    test('keeps Submit disabled until the overall slider is moved', () => {
      renderReviewForm();
      const submit = screen.getByRole('button', { name: 'Submit' });

      expect(submit).toHaveProperty('disabled', true);
      moveSlider('Overall (required)', 4);

      expect(submit).toHaveProperty('disabled', false);
    });

    test('sends the scores of the moved sliders, and null for the untouched ones', async () => {
      const { onSubmit } = renderReviewForm();

      moveSlider('Overall (required)', 4);
      moveSlider('Difficulty', 5);
      await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

      expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
        scores: {
          overall: 4,
          difficulty: 5,
          depth: null,
          relevance: null,
          applicability: null,
          timeliness: null,
        },
        text: '',
      });
    });
  });
});
