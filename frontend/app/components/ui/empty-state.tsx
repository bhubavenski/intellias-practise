import type { ReactNode } from 'react';

type EmptyStateProps = { icon: ReactNode; title: string; children: ReactNode };

/** A card in place of a list or a page that has nothing to show yet. */
export function EmptyState({ icon, title, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-xl border-[1.5px] border-gray-200 bg-white px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-lg bg-gray-100 text-gray-700">
        {icon}
      </span>
      <p className="mt-4 text-[15px] font-semibold text-gray-900">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-gray-500">{children}</p>
    </div>
  );
}
