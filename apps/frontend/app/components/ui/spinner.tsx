import { ArrowPathIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';

type SpinnerProps = { children: ReactNode; className?: string };

/** A turning icon before the text that says what's loading. */
export function Spinner({ children, className = '' }: SpinnerProps) {
  return (
    <span role="status" className={`flex items-center gap-2 ${className}`}>
      <ArrowPathIcon aria-hidden className="size-4 shrink-0 animate-spin" />
      {children}
    </span>
  );
}
