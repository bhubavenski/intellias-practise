import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { descriptionOf } from '~/tests/queries';
import { TextField } from '../text-field';

afterEach(cleanup);

describe('TextField', () => {
  test('is named by its label only, even with an action', () => {
    render(<TextField label="Name" action={<button type="button">Clear</button>} />);

    expect(screen.getByLabelText('Name').tagName).toBe('INPUT');
    expect(screen.getByRole('button', { name: 'Clear' })).toBeDefined();
  });

  test('describes the input with the hint, and replaces it with the error', () => {
    const { rerender } = render(<TextField label="Name" hint="Letters only" />);
    const input = screen.getByLabelText('Name');

    expect(descriptionOf(input)).toBe('Letters only');
    expect(input.getAttribute('aria-invalid')).toBeNull();

    rerender(<TextField label="Name" hint="Letters only" error="Enter a name" />);

    expect(descriptionOf(input)).toBe('Enter a name');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(screen.queryByText('Letters only')).toBeNull();
  });
});
