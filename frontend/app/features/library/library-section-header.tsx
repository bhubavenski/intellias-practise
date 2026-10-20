import type { ReactNode } from 'react';

type LibrarySectionHeaderProps = { id: string; title: string; action?: ReactNode };

/** `id` is the heading's, for the section's `aria-labelledby`. */
export function LibrarySectionHeader({ id, title, action }: LibrarySectionHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 id={id} className="min-w-0 text-2xl font-medium text-library-muted sm:text-4xl">
        {title}
      </h2>
      {action}
    </div>
  );
}
