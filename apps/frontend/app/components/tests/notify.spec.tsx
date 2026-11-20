import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { toast } from 'sonner';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { notify, Notifications, useNotificationsAbove } from '../notify';

afterEach(() => {
  toast.dismiss();
  cleanup();
  vi.restoreAllMocks();
});

function BarFixedAtTheBottom() {
  const bar = useRef<HTMLElement>(null);
  useNotificationsAbove(bar);

  return <footer ref={bar}>Publish</footer>;
}

function barHeightOnPage() {
  return document.documentElement.style.getPropertyValue('--bottom-bar-height');
}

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

  test('shows the notifications above a bar fixed at the bottom of the screen', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(65);
    render(
      <>
        <Notifications />
        <BarFixedAtTheBottom />
      </>
    );

    notify.info('Head’s up.');

    const toaster = (await screen.findByRole('status')).closest<HTMLElement>('[data-sonner-toaster]');
    expect(toaster?.style.getPropertyValue('--offset-bottom')).toBe(
      'calc(var(--bottom-bar-height, 0px) + 24px)'
    );
    expect(barHeightOnPage()).toBe('65px');
  });

  test('shows the notifications at the bottom of the screen again once the bar is gone', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(65);
    const bar = render(<BarFixedAtTheBottom />);

    bar.unmount();

    expect(barHeightOnPage()).toBe('');
  });
});
