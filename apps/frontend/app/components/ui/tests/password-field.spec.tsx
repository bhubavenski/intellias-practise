import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { PasswordField } from '../password-field';

afterEach(cleanup);

describe('PasswordField', () => {
  test('is named by its label only, even with the show/hide button', () => {
    render(<PasswordField label="Password" />);

    expect(screen.getByLabelText('Password').tagName).toBe('INPUT');
    expect(screen.getByRole('button', { name: 'Show password' })).toBeDefined();
  });

  test('the show/hide button shows and hides the password', async () => {
    const user = userEvent.setup();
    render(<PasswordField label="Password" />);
    const password = screen.getByLabelText('Password');

    expect(password).toHaveProperty('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveProperty('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveProperty('type', 'password');
  });
});
