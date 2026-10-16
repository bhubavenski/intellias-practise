import { ExclamationCircleIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';

type ErrorAlertProps = { className?: string; children: ReactNode };

/** An error about a whole form or action, in a red box that screen readers announce. */
export function ErrorAlert({ className = '', children }: ErrorAlertProps) {
  const alertClassName = `flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 ${className}`;

  return (
    <p role="alert" className={alertClassName}>
      <ExclamationCircleIcon className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}
