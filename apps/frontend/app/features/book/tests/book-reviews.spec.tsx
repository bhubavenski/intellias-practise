import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { RatingSummary } from '~/api/generated';
import type { ReviewList } from '../book-page.hook';
import { BookReviews } from '../book-reviews';
import { NO_RATINGS } from './no-ratings';

afterEach(cleanup);

const LOADED_EMPTY_LIST: ReviewList = {
  status: 'loaded',
  reviews: [],
  hasMore: false,
  isLoadingMore: false,
  loadMore: () => {},
};

function makeSummaryOfReviews(reviewCount: number): RatingSummary {
  const average = reviewCount === 0 ? null : 4;
  return { ...NO_RATINGS, overall: { average, count: reviewCount } };
}

describe('BookReviews', () => {
  describe('few reviews warning', () => {
    test('warns that the levels can still change for a book with 4 reviews', () => {
      render(<BookReviews summary={makeSummaryOfReviews(4)} reviewList={LOADED_EMPTY_LIST} />);

      screen.getByText(
        'Only 4 readers have reviewed this book, so the averages below are a first impression. Until it has 5 reviews, a single new one can move a scale to another level.'
      );
    });

    test('says "1 reader has" for a book with a single review', () => {
      render(<BookReviews summary={makeSummaryOfReviews(1)} reviewList={LOADED_EMPTY_LIST} />);

      screen.getByText(/^Only 1 reader has reviewed this book/);
    });

    test.each([0, 5])('is left out for a book with %i reviews', (reviewCount) => {
      render(
        <BookReviews summary={makeSummaryOfReviews(reviewCount)} reviewList={LOADED_EMPTY_LIST} />
      );

      expect(screen.queryByText(/^Only/)).toBeNull();
    });
  });
});
