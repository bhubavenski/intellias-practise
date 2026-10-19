import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ok, okAsync, ResultAsync, type Result } from 'neverthrow';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CallError } from '~/api/errors';
import type { SearchTagsError, Tag } from '~/api/generated';
import { findTags } from '~/features/catalog/catalog.data';
import { TagListField } from '../tag-list-field';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/catalog/catalog.data');

beforeEach(() => {
  vi.mocked(findTags).mockReturnValue(
    okAsync([
      { id: 1, name: 'Software engineering' },
      { id: 2, name: 'Software architecture' },
    ])
  );
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function TagListWithState({ initialTags }: { initialTags: string[] }) {
  const [tags, setTags] = useState(initialTags);

  return <TagListField tags={tags} onChange={setTags} />;
}

function renderTags(initialTags: string[] = []) {
  render(<TagListWithState initialTags={initialTags} />);
}

function listedTags() {
  const items = screen.getByRole('list', { name: 'Tags:' }).querySelectorAll('li');
  return Array.from(items, (item) => item.textContent);
}

describe('TagListField', () => {
  test('labels the tags "Tags:"', () => {
    renderTags(['Clean code']);

    screen.getByRole('list', { name: 'Tags:' });
  });

  test('opens an empty tag with the focus in it on "+"', async () => {
    renderTags();

    await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));

    const input = screen.getByRole('combobox', { name: 'New tag' });
    expect(input).toHaveProperty('value', '');
    expect(document.activeElement).toBe(input);
  });

  test('suggests the tags that match what is typed', async () => {
    renderTags();
    await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));

    await userEvent.keyboard('soft');

    await screen.findByRole('option', { name: 'Software engineering' });
    screen.getByRole('option', { name: 'Software architecture' });
    expect(findTags).toHaveBeenLastCalledWith('soft');
  });

  test('shows that tags are being searched for until they arrive', async () => {
    let finish!: (result: Result<Tag[], SearchTagsError | CallError>) => void;
    vi.mocked(findTags).mockReturnValue(new ResultAsync(new Promise((resolve) => (finish = resolve))));
    renderTags();
    await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));

    await userEvent.keyboard('soft');

    expect((await screen.findByRole('status')).textContent).toBe('Searching for tags…');
    await waitFor(() => expect(findTags).toHaveBeenCalled());
    await act(async () => finish(ok([{ id: 1, name: 'Software engineering' }])));
    screen.getByRole('option', { name: 'Software engineering' });
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('adds what is typed on Enter, and closes the new tag', async () => {
    renderTags();
    await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));

    await userEvent.keyboard('Clean code');
    await screen.findByRole('option', { name: 'Add “Clean code”' });
    await userEvent.keyboard('{Enter}');

    expect(listedTags()).toEqual(['Clean code']);
    expect(screen.queryByRole('combobox', { name: 'New tag' })).toBeNull();
  });

  test('adds the suggestion chosen with the arrow keys on Enter', async () => {
    renderTags();
    await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));

    await userEvent.keyboard('soft');
    await screen.findByRole('option', { name: 'Software engineering' });
    await userEvent.keyboard('{ArrowDown}{Enter}');

    expect(listedTags()).toEqual(['Software engineering']);
  });

  test('adds a suggestion clicked with the mouse', async () => {
    renderTags();
    await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));

    await userEvent.keyboard('soft');
    await userEvent.click(await screen.findByRole('option', { name: 'Software architecture' }));

    expect(listedTags()).toEqual(['Software architecture']);
  });

  test("doesn't suggest a tag the post already has", async () => {
    renderTags(['Software engineering']);
    await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));

    await userEvent.keyboard('soft');

    await screen.findByRole('option', { name: 'Software architecture' });
    expect(screen.queryByRole('option', { name: 'Software engineering' })).toBeNull();
  });

  test('closes the new tag without adding it on Escape', async () => {
    renderTags();
    await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));

    await userEvent.keyboard('Clean code{Escape}');

    expect(listedTags()).toEqual([]);
    expect(screen.queryByRole('combobox', { name: 'New tag' })).toBeNull();
  });

  test('closes the empty new tag when the focus leaves it', async () => {
    renderTags();
    await userEvent.click(screen.getByRole('button', { name: 'Add a tag' }));

    await userEvent.tab();

    expect(screen.queryByRole('combobox', { name: 'New tag' })).toBeNull();
  });

  test('removes a tag with its ×', async () => {
    renderTags(['Clean code', 'Refactoring']);

    await userEvent.click(screen.getByRole('button', { name: 'Remove Clean code' }));

    expect(listedTags()).toEqual(['Refactoring']);
  });

  test('hides "+" once the post has 5 tags', () => {
    renderTags(['One', 'Two', 'Three', 'Four', 'Five']);

    expect(screen.queryByRole('button', { name: 'Add a tag' })).toBeNull();
  });
});
