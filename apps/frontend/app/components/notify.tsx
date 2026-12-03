import { useEffect, type RefObject } from 'react';
import { toast, Toaster } from 'sonner';
import { Notification, type NotificationVariant } from '~/components/ui/notification';

const DURATION_MS = 6000;

const BAR_HEIGHT_PROPERTY = '--bottom-bar-height';

/** Shows a message in the bottom right corner of the screen. */
export const notify = {
  info: (message: string) => show('info', message),
  warning: (message: string) => show('warning', message),
  error: (message: string) => show('error', message),
};

/** Where the notifications show: once, at the root of the app. */
export function Notifications() {
  return (
    <Toaster
      position="bottom-right"
      offset={{ bottom: `calc(var(${BAR_HEIGHT_PROPERTY}, 0px) + 24px)` }}
      mobileOffset={{ bottom: `calc(var(${BAR_HEIGHT_PROPERTY}, 0px) + 16px)` }}
    />
  );
}

/**
 * Shows the notifications above `bar`, which is fixed at the bottom of the screen, so that they
 * don't cover its buttons. The bar's height changes when its content wraps on a narrow screen.
 */
export function useNotificationsAbove(bar: RefObject<HTMLElement | null>) {
  useEffect(keepNotificationsAboveBar, [bar]);

  function keepNotificationsAboveBar() {
    const element = bar.current;
    if (!element) return;

    const rootStyle = document.documentElement.style;
    const setBarHeight = () => {
      rootStyle.setProperty(BAR_HEIGHT_PROPERTY, `${element.offsetHeight}px`);
    };
    setBarHeight();
    const observer = new ResizeObserver(setBarHeight);
    observer.observe(element);

    return () => {
      observer.disconnect();
      rootStyle.removeProperty(BAR_HEIGHT_PROPERTY);
    };
  }
}

function show(variant: NotificationVariant, message: string) {
  // The same message while it still shows replaces itself instead of piling up.
  toast.custom(() => <Notification variant={variant}>{message}</Notification>, {
    id: `${variant}:${message}`,
    duration: DURATION_MS,
  });
}
