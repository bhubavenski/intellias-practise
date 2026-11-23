import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import { TextField, type TextFieldProps } from './text-field';

export function PasswordField(props: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const type = isVisible ? 'text' : 'password';
  const toggleLabel = isVisible ? 'Hide password' : 'Show password';
  const ToggleIcon = isVisible ? EyeIcon : EyeSlashIcon;

  return (
    <TextField
      {...props}
      type={type}
      action={
        <button
          type="button"
          onClick={toggleVisibility}
          aria-label={toggleLabel}
          className="shrink-0 cursor-pointer rounded-md text-ink-400 transition-colors hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-gold-500"
        >
          <ToggleIcon className="size-4" />
        </button>
      }
    />
  );

  function toggleVisibility() {
    setIsVisible((visible) => !visible);
  }
}

type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'action'>;
