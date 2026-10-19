import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, describe, expect, test } from 'vitest';
import { notify, Notifications } from '../notify';

afterEach(() => {
  toast.dismiss();
  cleanup();
});

describe('notify', () => {
  test('shows an error in the notifications', async () => {
    render(<Notifications />);

    notify.error('Something went wrong. Please try again.');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Something went wrong. Please try again.');
  });

  test('shows the same message once while it is still showing', async () => {
    render(<Notifications />);

    notify.error('Something went wrong. Please try again.');
    notify.error('Something went wrong. Please try again.');

    await screen.findByRole('alert');
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(1));
  });

  test('shows the notifications in the bottom right corner', async () => {
    render(<Notifications />);

    notify.info('Head’s up.');

    const notification = (await screen.findByRole('status')).closest('li');
    expect(notification?.getAttribute('data-y-position')).toBe('bottom');
    expect(notification?.getAttribute('data-x-position')).toBe('right');
  });
});
