import { toast, Toaster } from 'sonner';
import { Notification, type NotificationVariant } from '~/components/ui/notification';

const DURATION_MS = 6000;

/** Shows a message in the bottom right corner of the screen. */
export const notify = {
  info: (message: string) => show('info', message),
  warning: (message: string) => show('warning', message),
  error: (message: string) => show('error', message),
};

/** Where the notifications show: once, at the root of the app. */
export function Notifications() {
  return <Toaster position="bottom-right" />;
}

function show(variant: NotificationVariant, message: string) {
  // The same message while it still shows replaces itself instead of piling up.
  toast.custom(() => <Notification variant={variant}>{message}</Notification>, {
    id: `${variant}:${message}`,
    duration: DURATION_MS,
  });
}
