const BORDERS = {
  valid:
    'border-line hover:border-neutral-300 focus-within:border-gold-400 focus-within:ring-gold-300/30',
  invalid: 'border-red-300 focus-within:border-red-400 focus-within:ring-red-100',
};

const MESSAGE_COLORS = {
  valid: 'text-ink-400',
  invalid: 'text-red-600',
};

/** The look of a field's label, of the box around its input, and of the hint or error under it. */
export function fieldStyles(error: string | undefined): FieldStyles {
  const state = error ? 'invalid' : 'valid';

  return {
    label: 'text-sm font-medium text-ink-950',
    box: `rounded-xl border bg-white shadow-soft transition focus-within:ring-4 ${BORDERS[state]}`,
    message: `text-xs ${MESSAGE_COLORS[state]}`,
  };
}

type FieldStyles = { label: string; box: string; message: string };
