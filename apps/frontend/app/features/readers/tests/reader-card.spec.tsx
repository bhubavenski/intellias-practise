import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, test } from 'vitest';
import type { UserListItem } from '~/api/generated';
import { ReaderCard } from '../reader-card';

afterEach(cleanup);

function makeListedUser(changes: Partial<UserListItem> = {}): UserListItem {
  return {
    user: { id: 8, name: 'maria' },
    bio: '',
    avatar: null,
    interests: [],
    followedAuthors: [],
    followerCount: 0,
    postCount: 0,
    likeCount: 0,
    ...changes,
  };
}

function renderCard(item: UserListItem, chosenTagNames: string[] = []) {
  render(
    <MemoryRouter>
      <ReaderCard item={item} chosenTagNames={chosenTagNames} chosenAuthorKeys={[]} />
    </MemoryRouter>
  );
}

describe('ReaderCard', () => {
  test('shortens a bio over 90 characters at its last whole word, with an ellipsis', () => {
    const bio =
      'QA engineer turned developer. I read about testing, TDD and agile, and look for the books that last.';

    renderCard(makeListedUser({ bio }));

    screen.getByText(
      'QA engineer turned developer. I read about testing, TDD and agile, and look for the books…'
    );
  });

  test('ends a bio cut after a full stop with the ellipsis alone', () => {
    const bio =
      'Database developer. PostgreSQL first, MySQL when I have to. I read about query planning. Indexes too.';

    renderCard(makeListedUser({ bio }));

    screen.getByText(
      'Database developer. PostgreSQL first, MySQL when I have to. I read about query planning…'
    );
  });

  test('shows the first 3 interests and authors, the chosen ones first, and links to the rest in About', () => {
    const interests = ['Java', 'Spring', 'Kotlin', 'Testing'].map((name, index) => ({
      id: index + 1,
      name,
    }));

    renderCard(makeListedUser({ interests }), ['testing']);

    const chips = screen.getByRole('list', { name: 'Interests and authors' });
    const labels = within(chips).getAllByRole('listitem').map((chip) => chip.textContent);
    expect(labels).toEqual(['Testing, chosen', 'Java', 'Spring', '']);
    const more = screen.getByRole('link', { name: "See all of maria's interests and authors" });
    expect(more.getAttribute('href')).toBe('/users/8?tab=about');
  });

  test('has no link to the rest for a reader with 3 interests and authors or fewer', () => {
    const interests = [{ id: 1, name: 'Java' }];

    renderCard(makeListedUser({ interests }));

    expect(screen.queryByRole('link', { name: /See all/ })).toBeNull();
  });
});
