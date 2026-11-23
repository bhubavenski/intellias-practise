import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { descriptionOf, removeButtonNames } from '~/tests/queries';
import { ChipCombobox } from '../chip-combobox';

afterEach(cleanup);

const TOPICS = ['Law', 'Ethics', 'European Law', 'Software Architecture'];

/** A ChipCombobox that keeps its selection, with the topics whose name contains the query. */
function TopicsCombobox({ initial, hint, error }: TopicsComboboxProps) {
  const [selected, setSelected] = useState(initial);
  const [query, setQuery] = useState('');
  const options = topicsMatching(query);

  return (
    <ChipCombobox
      label="Topics"
      hint={hint}
      error={error}
      selected={selected}
      onChange={setSelected}
      query={query}
      onQueryChange={setQuery}
      options={options}
      keyOf={lowercase}
      labelOf={String}
    />
  );

  function topicsMatching(text: string) {
    if (text === '') return [];
    return TOPICS.filter((topic) => lowercase(topic).includes(lowercase(text)));
  }

  function lowercase(topic: string) {
    return topic.toLowerCase();
  }
}

function renderTopics(props: TopicsComboboxProps) {
  const user = userEvent.setup();
  render(<TopicsCombobox {...props} />);
  const input = screen.getByRole<HTMLInputElement>('combobox', { name: 'Topics' });
  return { user, input };
}

function activeOptionOf(input: HTMLElement) {
  const id = input.getAttribute('aria-activedescendant');
  return id ? document.getElementById(id)?.textContent : undefined;
}

describe('ChipCombobox', () => {
  test('shows each selected item as a chip, which its Remove button removes', async () => {
    const { user } = renderTopics({ initial: ['Law', 'Ethics'] });

    expect(removeButtonNames()).toEqual(['Remove Law', 'Remove Ethics']);

    await user.click(screen.getByRole('button', { name: 'Remove Law' }));

    expect(removeButtonNames()).toEqual(['Remove Ethics']);
  });

  describe('with the keyboard', () => {
    test('makes the first option active while typing, and moves between options with the arrow keys', async () => {
      const { user, input } = renderTopics({ initial: [] });

      await user.type(input, 'law');
      expect(activeOptionOf(input)).toBe('Law');

      await user.keyboard('{ArrowDown}');
      expect(activeOptionOf(input)).toBe('European Law');

      await user.keyboard('{ArrowUp}');
      expect(activeOptionOf(input)).toBe('Law');
    });

    test('adds the active option as a chip on Enter, and empties the input', async () => {
      const { user, input } = renderTopics({ initial: ['Ethics'] });

      await user.type(input, 'law');
      await user.keyboard('{ArrowDown}{Enter}');

      expect(removeButtonNames()).toEqual(['Remove Ethics', 'Remove European Law']);
      expect(input.value).toBe('');
      expect(screen.queryByRole('option')).toBeNull();
    });

    test('removes a selected option chosen again with Enter', async () => {
      const { user, input } = renderTopics({ initial: ['Law', 'Ethics'] });

      await user.type(input, 'eth');
      expect(screen.getByRole('option', { name: 'Ethics' }).getAttribute('aria-selected')).toBe(
        'true'
      );
      await user.keyboard('{Enter}');

      expect(removeButtonNames()).toEqual(['Remove Law']);
    });

    test('removes the last chip on Backspace in the empty input', async () => {
      const { user, input } = renderTopics({ initial: ['Law', 'Ethics'] });

      await user.click(input);
      await user.keyboard('{Backspace}');

      expect(removeButtonNames()).toEqual(['Remove Law']);
    });

    test('deletes a character, not a chip, on Backspace in an input with text', async () => {
      const { user, input } = renderTopics({ initial: ['Law'] });

      await user.type(input, 'et');
      await user.keyboard('{Backspace}');

      expect(input.value).toBe('e');
      expect(removeButtonNames()).toEqual(['Remove Law']);
    });

    test('empties the input when Escape closes the list', async () => {
      const { user, input } = renderTopics({ initial: [] });

      await user.type(input, 'law');
      await user.keyboard('{Escape}');

      expect(input.value).toBe('');
      expect(screen.queryByRole('option')).toBeNull();
    });
  });

  test('describes the input with the hint, and replaces it with the error', () => {
    const { rerender } = render(<TopicsCombobox initial={[]} hint="Pick up to 3" />);
    const input = screen.getByRole('combobox', { name: 'Topics' });

    expect(descriptionOf(input)).toBe('Pick up to 3');
    expect(input.getAttribute('aria-invalid')).toBeNull();

    rerender(<TopicsCombobox initial={[]} hint="Pick up to 3" error="Pick fewer topics" />);

    expect(descriptionOf(input)).toBe('Pick fewer topics');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(screen.queryByText('Pick up to 3')).toBeNull();
  });
});

type TopicsComboboxProps = { initial: string[]; hint?: string; error?: string };
