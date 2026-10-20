import { XMarkIcon } from '@heroicons/react/24/outline';

type ChosenFilterProps = { label: string; removeLabel: string; onRemove: () => void };

/** A chosen tag or book, as a pill that removes it. */
export function ChosenFilter({ label, removeLabel, onRemove }: ChosenFilterProps) {
  return (
    <button
      type="button"
      aria-label={removeLabel}
      onClick={onRemove}
      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-neutral-900 pr-2.5 pl-3.5 text-sm text-white transition hover:bg-black"
    >
      {label}
      <XMarkIcon aria-hidden className="size-4" />
    </button>
  );
}
