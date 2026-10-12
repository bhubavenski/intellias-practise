import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { EyeIcon, EyeOffIcon } from './icons';

type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  icon?: ReactNode;
  /** Shown under the field until there's an error. */
  hint?: string;
  error?: string;
};

/** A labelled input. A password field gets a button that shows and hides the password. */
export function TextField({
  label,
  icon,
  hint,
  error,
  type = 'text',
  ...inputProps
}: TextFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const messageId = `${id}-message`;
  const isPassword = type === 'password';
  const [isVisible, setIsVisible] = useState(false);

  const message = error ?? hint;
  const borderColor = error
    ? 'border-red-300 focus-within:border-red-400 focus-within:ring-red-100'
    : 'border-line hover:border-neutral-300 focus-within:border-gold-400 focus-within:ring-gold-300/30';
  const messageColor = error ? 'text-red-600' : 'text-ink-400';

  return (
    // The input is named by the label's text only, so the show/hide button doesn't join its name.
    <label className="flex flex-col gap-2">
      <span id={labelId} className="text-sm font-medium text-ink-950">
        {label}
      </span>
      <span
        className={`flex h-12 items-center gap-3 rounded-xl border bg-white px-4 shadow-soft transition focus-within:ring-4 ${borderColor}`}
      >
        {icon && (
          <span className="shrink-0 text-ink-400" aria-hidden="true">
            {icon}
          </span>
        )}
        <input
          type={isPassword && isVisible ? 'text' : type}
          aria-labelledby={labelId}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className="h-full w-full bg-transparent text-sm text-ink-950 outline-none placeholder:text-ink-400"
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setIsVisible((visible) => !visible)}
            aria-label={isVisible ? 'Hide password' : 'Show password'}
            className="shrink-0 cursor-pointer rounded-md text-ink-400 transition-colors hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-gold-500"
          >
            {isVisible ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
          </button>
        )}
      </span>
      {message && (
        <span id={messageId} className={`text-xs ${messageColor}`}>
          {message}
        </span>
      )}
    </label>
  );
}
