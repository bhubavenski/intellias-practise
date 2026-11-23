import {
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline';
import type { ComponentType, ReactNode } from 'react';

const VARIANTS: Record<NotificationVariant, VariantStyle> = {
  info: {
    Icon: InformationCircleIcon,
    className: 'border-notice-info-border bg-notice-info-bg text-notice-info',
    role: 'status',
  },
  warning: {
    Icon: ExclamationCircleIcon,
    className: 'border-notice-warning-border bg-notice-warning-bg text-notice-warning',
    role: 'status',
  },
  error: {
    Icon: ExclamationTriangleIcon,
    className: 'border-notice-error-border bg-notice-error-bg text-notice-error',
    role: 'alert',
  },
};

/** A message that shows over the page for a moment; `notify` shows it. */
export function Notification({ variant, children }: NotificationProps) {
  const { Icon, className, role } = VARIANTS[variant];
  const boxClassName = `flex w-full items-center gap-4 rounded-lg border px-5 py-5 shadow-card ${className}`;

  return (
    <div role={role} className={boxClassName}>
      <Icon aria-hidden className="size-8 shrink-0" />
      <p className="text-lg leading-snug font-semibold text-ink-950">{children}</p>
    </div>
  );
}

export type NotificationVariant = 'info' | 'warning' | 'error';

type VariantStyle = {
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  className: string;
  /** An error is announced at once; the others wait for a pause. */
  role: 'alert' | 'status';
};

type NotificationProps = { variant: NotificationVariant; children: ReactNode };
