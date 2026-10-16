import { useId, type ComponentProps, type ReactNode } from 'react';
import { fieldStyles } from './field-styles';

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
  const styles = fieldStyles(error);
  const boxClassName = `flex h-12 items-center gap-3 px-4 ${styles.box}`;

  return (
    // The input is named by the label's text only, so the action doesn't join its name.
    <label className="flex flex-col gap-2">
      <span id={labelId} className={styles.label}>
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
        <span id={messageId} className={styles.message}>
          {message}
        </span>
      )}
    </label>
  );
}
