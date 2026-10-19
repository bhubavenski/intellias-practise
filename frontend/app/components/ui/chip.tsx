import { XMarkIcon } from '@heroicons/react/24/outline';

type ChipProps = {
  label: string;
  /** Adds a button that removes the chip. */
  onRemove?: () => void;
};

export function Chip({ label, onRemove }: ChipProps) {
  const removeLabel = `Remove ${label}`;

  return (
    <span className="inline-flex h-8 items-center gap-1 rounded-full border border-line bg-canvas px-3 text-sm text-ink-700">
      {label}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          className="-mr-1.5 cursor-pointer rounded-full p-0.5 text-ink-400 transition hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-gold-500"
        >
          <XMarkIcon className="size-4" />
        </button>
      )}
    </span>
  );
}
