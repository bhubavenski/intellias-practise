import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import type { RatingSummary } from '~/api/generated';
import { RatingSummaryList } from '../rating-summary-list';
import { NO_RATINGS } from './no-ratings';

afterEach(cleanup);

function makeSummaryWithDifficulty(average: number): RatingSummary {
  return {
    ...NO_RATINGS,
    overall: { average: 4, count: 6 },
    difficulty: { average, count: 6 },
  };
}

function renderWithDifficultyThree() {
  render(<RatingSummaryList summary={makeSummaryWithDifficulty(3)} />);
  return screen.getByRole('button', { name: 'What the Difficulty levels mean' });
}

describe('RatingSummaryList', () => {
  describe('level', () => {
    test.each([
      { average: 1, verdict: 'For beginners' },
      { average: 1.7, verdict: 'For beginners' },
      { average: 1.8, verdict: 'For readers who know the basics' },
      { average: 3, verdict: 'For readers with some experience' },
      { average: 4.1, verdict: 'For advanced readers' },
      { average: 4.2, verdict: 'For professionals' },
      { average: 5, verdict: 'For professionals' },
    ])('says "$verdict" for a Difficulty average of $average', ({ average, verdict }) => {
      render(<RatingSummaryList summary={makeSummaryWithDifficulty(average)} />);

      screen.getByText(verdict);
    });

    test('shows no level and no info button for scales without scores', () => {
      render(<RatingSummaryList summary={NO_RATINGS} />);

      expect(screen.getAllByText('No scores yet')).toHaveLength(5);
      expect(screen.queryByRole('button')).toBeNull();
    });
  });

  describe('levels info', () => {
    test("lists the scale's five levels, marking the book's level", async () => {
      const info = renderWithDifficultyThree();

      await userEvent.hover(info);

      screen.getByText('Difficulty levels');
      for (const name of ['Beginner', 'Elementary', 'Advanced', 'Professional']) {
        screen.getByText(name);
      }
      const bookLevel = screen.getByRole('listitem', { current: true });
      expect(bookLevel.textContent).toBe('IntermediateExpects some practice with the topic.');
    });

    test('opens while the mouse hovers over the button and closes when it leaves', async () => {
      const info = renderWithDifficultyThree();

      await userEvent.hover(info);
      screen.getByText('Difficulty levels');
      await userEvent.unhover(info);

      expect(screen.queryByText('Difficulty levels')).toBeNull();
    });

    test('opens on a tap, and closes on a tap outside it', async () => {
      const info = renderWithDifficultyThree();

      await userEvent.pointer({ keys: '[TouchA]', target: info });
      screen.getByText('Difficulty levels');
      await userEvent.pointer({ keys: '[TouchA]', target: document.body });

      expect(screen.queryByText('Difficulty levels')).toBeNull();
    });

    test('stays open after a click once the mouse leaves, until a click outside it', async () => {
      const info = renderWithDifficultyThree();

      await userEvent.click(info);
      await userEvent.unhover(info);
      screen.getByText('Difficulty levels');
      await userEvent.click(document.body);

      expect(screen.queryByText('Difficulty levels')).toBeNull();
    });

    test('opens from the keyboard and closes on Escape', async () => {
      renderWithDifficultyThree();

      await userEvent.tab();
      await userEvent.keyboard('{Enter}');
      screen.getByText('Difficulty levels');
      await userEvent.keyboard('{Escape}');

      expect(screen.queryByText('Difficulty levels')).toBeNull();
    });
  });
});
