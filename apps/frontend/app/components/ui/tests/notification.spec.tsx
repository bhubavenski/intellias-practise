import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { Notification } from '../notification';

afterEach(cleanup);

describe('Notification', () => {
  test('shows its message', () => {
    render(<Notification variant="info">Head’s up.</Notification>);

    expect(screen.getByText('Head’s up.')).toBeTruthy();
  });

  test('is announced at once when it is an error', () => {
    render(<Notification variant="error">Sorry.</Notification>);

    expect(screen.getByRole('alert').textContent).toBe('Sorry.');
  });

  test.each(['info', 'warning'] as const)(
    'waits for a pause to be announced when it is %s',
    (variant) => {
      render(<Notification variant={variant}>You sure?</Notification>);

      expect(screen.getByRole('status').textContent).toBe('You sure?');
      expect(screen.queryByRole('alert')).toBeNull();
    }
  );
});
