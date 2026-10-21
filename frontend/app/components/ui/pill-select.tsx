import { ChevronDownIcon } from '@heroicons/react/24/outline';
import type { ChangeEvent, ReactNode } from 'react';

type PillSelectProps = {
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  children: ReactNode;
};

export function PillSelect({ label, value, onChange, children }: PillSelectProps) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={onChange}
        className="h-9 cursor-pointer appearance-none rounded-full border border-neutral-300 bg-white pr-9 pl-4 text-sm text-neutral-900 outline-none hover:border-neutral-900 focus:border-neutral-900"
      >
        {children}
      </select>
      <ChevronDownIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-neutral-500"
      />
    </div>
  );
}
