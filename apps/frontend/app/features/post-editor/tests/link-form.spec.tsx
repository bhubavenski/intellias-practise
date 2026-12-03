import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { LinkForm } from '../link-form';

afterEach(() => {
  cleanup();
});

function renderLinkForm() {
  const onSave = vi.fn();
  render(<LinkForm initialUrl="" onSave={onSave} onCancel={vi.fn()} />);
  const addressInput = screen.getByRole('textbox', { name: 'Link address' });

  return { addressInput, onSave };
}

describe('LinkForm', () => {
  test('saves an http:// address on Enter', async () => {
    const { addressInput, onSave } = renderLinkForm();

    await userEvent.type(addressInput, 'http://openlibrary.org{Enter}');

    expect(onSave).toHaveBeenCalledWith('http://openlibrary.org');
  });

  test('refuses an ftp:// address and asks for https:// or http://', async () => {
    const { addressInput, onSave } = renderLinkForm();

    await userEvent.type(addressInput, 'ftp://openlibrary.org');
    await userEvent.click(screen.getByRole('button', { name: 'Save link' }));

    screen.getByText('Enter an address that starts with https:// or http://');
    expect(onSave).not.toHaveBeenCalled();
  });
});
