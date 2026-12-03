import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, test } from 'vitest';
import type { PostAuthor } from '~/api/generated';
import { DEFAULT_AVATAR_URL } from '~/components/avatar';
import { PostContent } from '../post-content';

afterEach(cleanup);

const portrait = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };

function renderPostContent(author: PostAuthor) {
  render(
    <MemoryRouter>
      <PostContent
        author={author}
        title="Finished Clean Code"
        summary={null}
        body="I started it for the rules, and kept reading for the examples."
        createdAt="2022-06-07T09:30:00.000Z"
        visibility="public"
      />
    </MemoryRouter>
  );
}

function avatarUrlNextTo(authorName: string) {
  return screen.getByRole('link', { name: authorName }).querySelector('img')?.getAttribute('src');
}

describe('PostContent', () => {
  test("shows the author's picture from the API next to their name", () => {
    renderPostContent({ id: 8, name: 'maria', avatar: portrait });

    expect(avatarUrlNextTo('maria')).toBe(`http://localhost:3000/images/${portrait.id}`);
  });

  test('shows the dog with a book next to the name of an author without a picture', () => {
    renderPostContent({ id: 8, name: 'maria', avatar: null });

    expect(avatarUrlNextTo('maria')).toBe(DEFAULT_AVATAR_URL);
  });
});
