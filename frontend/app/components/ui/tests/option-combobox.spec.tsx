import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { OptionCombobox } from '../option-combobox';

afterEach(() => {
  cleanup();
});

function renderTagCombobox(onChoose: (name: string) => void = vi.fn()) {
  render(
    <OptionCombobox<string>
      label="Add a tag"
      placeholder="Add a tag"
      options={['Testing', 'Java']}
      keyOf={nameOf}
      textOf={nameOf}
      renderOption={nameOf}
      noOptionsText="No tags to add"
      onChoose={onChoose}
    />
  );
}

function nameOf(name: string) {
  return name;
}

async function shownOptions() {
  const options = await screen.findAllByRole('option');
  return options.map((option) => option.textContent);
}

describe('OptionCombobox', () => {
  test('opens every option on a click, and chooses the clicked one', async () => {
    const onChoose = vi.fn();
    renderTagCombobox(onChoose);

    await userEvent.click(screen.getByRole('combobox', { name: 'Add a tag' }));
    expect(await shownOptions()).toEqual(['Testing', 'Java']);
    await userEvent.click(screen.getByRole('option', { name: 'Java' }));

    expect(onChoose).toHaveBeenCalledExactlyOnceWith('Java');
  });

  test('opens the options again on a click after a choice', async () => {
    renderTagCombobox();
    const input = screen.getByRole('combobox', { name: 'Add a tag' });
    await userEvent.click(input);
    await userEvent.click(await screen.findByRole('option', { name: 'Java' }));

    await userEvent.click(input);

    expect(await shownOptions()).toEqual(['Testing', 'Java']);
  });

  test('keeps the options that have what is typed, in any case', async () => {
    renderTagCombobox();

    await userEvent.type(screen.getByRole('combobox', { name: 'Add a tag' }), 'JAV');

    expect(await shownOptions()).toEqual(['Java']);
  });

  test('shows the text for no options when none has what is typed', async () => {
    renderTagCombobox();

    await userEvent.type(screen.getByRole('combobox', { name: 'Add a tag' }), 'kotlin');

    await screen.findByText('No tags to add');
    expect(screen.queryByRole('option')).toBeNull();
  });
});
