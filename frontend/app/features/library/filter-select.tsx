import { ChevronDownIcon } from '@heroicons/react/24/outline';
import type { ChangeEvent, ReactNode } from 'react';

type FilterSelectProps = {
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  children: ReactNode;
};

/**
 * A select of the bar, in the search's style, with a line after it but the last of a row: rows of
 * 2, then of 4, and all 7 in one row on a wide screen. It's as wide as its chosen option, not its
 * longest one, so that the row gives each select the room its text needs.
 */
export function FilterSelect({ label, value, onChange, children }: FilterSelectProps) {
  return (
    <div className="relative min-w-0 border-library-line sm:border-r sm:px-6 sm:even:border-r-0 lg:even:border-r lg:[&:nth-child(4n)]:border-r-0 xl:px-4 xl:[&:nth-child(4n)]:border-r sm:last:border-r-0 xl:last:border-r-0">
      <select
        aria-label={label}
        value={value}
        onChange={onChange}
        className="w-full cursor-pointer appearance-none bg-transparent py-2 pr-8 pl-3 text-library-muted outline-none field-sizing-content sm:pl-0"
      >
        {children}
      </select>
      <ChevronDownIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2 size-5 -translate-y-1/2 text-library-muted sm:right-6 xl:right-4"
      />
    </div>
  );
}
