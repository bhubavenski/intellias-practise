import { useId, type ComponentProps } from 'react';
import { fieldStyles } from './field-styles';

export type TextAreaFieldProps = ComponentProps<'textarea'> & {
  label: string;
  /** Shown under the field until there's an error. */
  hint?: string;
  error?: string;
  /** How much of `maxLength` is written, e.g. `120 / 400`, at the end of the line under it. */
  counter?: string;
};

export function TextAreaField({ label, hint, error, counter, ...textAreaProps }: TextAreaFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  const isInvalid = error ? true : undefined;
  const describedBy = message ? messageId : undefined;
  const styles = fieldStyles(error);

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-2">
        <span className={styles.label}>{label}</span>
        <span className={styles.box}>
          <textarea
            aria-invalid={isInvalid}
            aria-describedby={describedBy}
            className="block w-full resize-y rounded-xl bg-transparent px-4 py-3 text-sm leading-6 text-ink-950 outline-none placeholder:text-ink-400"
            {...textAreaProps}
          />
        </span>
      </label>
      <div className="flex items-start justify-between gap-4">
        <span id={messageId} className={styles.message}>
          {message}
        </span>
        {counter && <span className="shrink-0 text-xs text-ink-400">{counter}</span>}
      </div>
    </div>
  );
}
