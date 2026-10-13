import { useId, type ComponentProps, type ReactNode } from 'react';

export type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  icon?: ReactNode;
  /** Shown under the field until there's an error. */
  hint?: string;
  error?: string;
  /** A control inside the field, after the input, e.g. a button. */
  action?: ReactNode;
};

export function TextField({ label, icon, hint, error, action, ...inputProps }: TextFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const messageId = `${id}-message`;
  const message = error ?? hint;
  const isInvalid = error ? true : undefined;
  const describedBy = message ? messageId : undefined;
  const borderColor = error
    ? 'border-red-300 focus-within:border-red-400 focus-within:ring-red-100'
    : 'border-line hover:border-neutral-300 focus-within:border-gold-400 focus-within:ring-gold-300/30';
  const boxClassName = `flex h-12 items-center gap-3 rounded-xl border bg-white px-4 shadow-soft transition focus-within:ring-4 ${borderColor}`;
  const messageClassName = `text-xs ${error ? 'text-red-600' : 'text-ink-400'}`;

  return (
    // The input is named by the label's text only, so the action doesn't join its name.
    <label className="flex flex-col gap-2">
      <span id={labelId} className="text-sm font-medium text-ink-950">
        {label}
      </span>
      <span className={boxClassName}>
        {icon && (
          <span className="shrink-0 text-ink-400" aria-hidden="true">
            {icon}
          </span>
        )}
        <input
          aria-labelledby={labelId}
          aria-invalid={isInvalid}
          aria-describedby={describedBy}
          className="h-full w-full bg-transparent text-sm text-ink-950 outline-none placeholder:text-ink-400"
          {...inputProps}
        />
        {action}
      </span>
      {message && (
        <span id={messageId} className={messageClassName}>
          {message}
        </span>
      )}
    </label>
  );
}
