import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { okAsync } from 'neverthrow';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Tag } from '~/api/generated';
import { findTags } from '~/features/catalog/catalog.data';
import { removeButtonNames } from '~/tests/queries';
import { InterestsField } from '../interests-field';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/catalog/catalog.data');

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

/** An InterestsField that keeps the chosen names. */
function ChosenInterests({ initial }: { initial: string[] }) {
  const [names, setNames] = useState(initial);

  return <InterestsField names={names} onChange={setNames} />;
}

function renderField(initial: string[], found: Tag[]) {
  vi.mocked(findTags).mockReturnValue(okAsync(found));
  const user = userEvent.setup();
  render(<ChosenInterests initial={initial} />);
  const input = screen.getByRole<HTMLInputElement>('combobox', { name: 'Topics' });
  return { user, input };
}

function optionNames() {
  return screen.queryAllByRole('option').map((option) => option.textContent);
}

describe('InterestsField', () => {
  test('lists the tags found for the typed name, then the option to add it', async () => {
    const { user, input } = renderField([], [{ id: 1, name: 'Law of Contracts' }]);

    await user.type(input, 'law');

    await screen.findByRole('option', { name: 'Law of Contracts' });
    expect(optionNames()).toEqual(['Law of Contracts', 'Add “law”']);
    expect(findTags).toHaveBeenCalledExactlyOnceWith('law');
  });

  test('offers no Add option when a found tag has the typed name, in another case and spacing', async () => {
    const { user, input } = renderField([], [{ id: 1, name: 'Domain Driven Design' }]);

    await user.type(input, ' domain  DRIVEN design');

    await screen.findByRole('option', { name: 'Domain Driven Design' });
    expect(optionNames()).toEqual(['Domain Driven Design']);
  });

  test('offers no Add option for a name that is already chosen', async () => {
    const { user, input } = renderField(['Law'], []);

    await user.type(input, 'LAW');

    expect(optionNames()).toEqual([]);
  });

  test('adds a one-character name without searching', async () => {
    const { user, input } = renderField([], []);

    await user.type(input, 'C');
    await user.keyboard('{Enter}');

    expect(removeButtonNames()).toEqual(['Remove C']);
    expect(findTags).not.toHaveBeenCalled();
  });

  test('adds the typed name with its whitespace cleaned, as the API stores it', async () => {
    const { user, input } = renderField(['Law'], []);

    await user.type(input, '  Domain   Driven  ');
    expect(optionNames()).toEqual(['Add “Domain Driven”']);
    await user.keyboard('{Enter}');

    expect(removeButtonNames()).toEqual(['Remove Law', 'Remove Domain Driven']);
  });

  test('adds a found tag with its stored name', async () => {
    const { user, input } = renderField([], [{ id: 1, name: 'Software Architecture' }]);

    await user.type(input, 'architec');
    await screen.findByRole('option', { name: 'Software Architecture' });
    await user.keyboard('{Enter}');

    expect(removeButtonNames()).toEqual(['Remove Software Architecture']);
  });
});
