import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, test } from 'vitest';
import type { BookReview, Image } from '~/api/generated';
import { DEFAULT_AVATAR_URL } from '~/components/avatar';
import { ReviewCard } from '../review-card';

afterEach(cleanup);

function makeReview(avatar: Image | null): BookReview {
  return {
    id: 20,
    reviewer: { id: 120, name: 'ivan', avatar },
    scores: {
      overall: 4,
      difficulty: null,
      depth: null,
      relevance: null,
      applicability: null,
      timeliness: null,
    },
    text: 'Read it twice.',
    createdAt: '2026-10-12T09:30:00.000Z',
    updatedAt: '2026-10-12T09:30:00.000Z',
  };
}

function renderReviewCard(review: BookReview) {
  const { container } = render(
    <MemoryRouter>
      <ReviewCard review={review} />
    </MemoryRouter>
  );
  return container;
}

function avatarOf(card: HTMLElement) {
  return card.querySelector('img')?.getAttribute('src');
}

describe('ReviewCard', () => {
  test("shows the reviewer's picture", () => {
    const avatar = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };

    const card = renderReviewCard(makeReview(avatar));

    expect(avatarOf(card)).toBe(`http://localhost:3000/images/${avatar.id}`);
  });

  test('shows the dog with a book for a reviewer without a picture', () => {
    const card = renderReviewCard(makeReview(null));

    expect(avatarOf(card)).toBe(DEFAULT_AVATAR_URL);
  });
});
