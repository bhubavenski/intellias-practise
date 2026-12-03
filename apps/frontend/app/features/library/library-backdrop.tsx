import type { ReactNode } from 'react';

/**
 * The library's top part on its beige backdrop. The backdrop ends a fixed distance above the end
 * of its content, so that the last row of covers hangs out of it.
 */
export function LibraryBackdrop({ children }: LibraryBackdropProps) {
  return (
    <div className="relative">
      <div aria-hidden className="absolute inset-x-0 top-0 bottom-52 flex">
        <div className="flex-1 rounded-bl-[5rem] bg-library-backdrop lg:rounded-bl-[9rem]" />
        <div className="hidden w-[31%] bg-library-backdrop-side lg:block" />
      </div>
      <div className="relative mx-auto max-w-7xl px-4 pt-10 sm:px-8 lg:pt-16">{children}</div>
    </div>
  );
}

type LibraryBackdropProps = { children: ReactNode };
