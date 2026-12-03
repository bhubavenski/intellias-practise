import type { ReactNode } from 'react';

/** A card in place of a list or a page that has nothing to show yet. */
export function EmptyState({ icon, title, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-3xl bg-profile-featured px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-white text-black shadow-profile-button [&>svg]:size-5">
        {icon}
      </span>
      <p className="mt-3 text-base font-medium text-black">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-neutral-600">{children}</p>
    </div>
  );
}

type EmptyStateProps = { icon: ReactNode; title: string; children: ReactNode };
