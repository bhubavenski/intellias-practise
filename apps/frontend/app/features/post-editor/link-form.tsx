import { CheckIcon } from '@heroicons/react/24/outline';
import { useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { z } from 'zod';
import { usePrefillForms } from '~/prefill-forms';
import { SAMPLE_LINK_URL } from '~/sample-form-values';

const linkUrlSchema = z.union([z.literal(''), z.url({ protocol: /^https?$/ })]);

type LinkFormProps = {
  initialUrl: string;
  onSave: (url: string) => void;
  onCancel: () => void;
};

/** The address of the selected text's link. Escape leaves the link as it was. */
export function LinkForm({ initialUrl, onSave, onCancel }: LinkFormProps) {
  const prefillForms = usePrefillForms();
  const isPrefilled = initialUrl === '' && prefillForms;
  const [url, setUrl] = useState(isPrefilled ? SAMPLE_LINK_URL : initialUrl);
  const [error, setError] = useState<string>();
  const isInvalid = error ? true : undefined;

  return (
    <form onSubmit={save} className="flex items-center gap-2">
      <input
        type="url"
        aria-label="Link address"
        aria-invalid={isInvalid}
        aria-describedby="link-error"
        placeholder="https://"
        autoFocus
        value={url}
        onChange={changeUrl}
        onKeyDown={cancelOnEscape}
        className="h-9 w-64 rounded-lg bg-white/10 px-3 text-sm text-white outline-none placeholder:text-white/50 aria-invalid:ring-2 aria-invalid:ring-red-400"
      />
      <button
        type="submit"
        aria-label="Save link"
        className="grid size-9 cursor-pointer place-items-center rounded-lg bg-editor-accent text-white"
      >
        <CheckIcon className="size-4" />
      </button>
      {error && (
        <p id="link-error" className="text-xs text-red-300">
          {error}
        </p>
      )}
    </form>
  );

  function changeUrl(event: ChangeEvent<HTMLInputElement>) {
    setUrl(event.target.value);
    setError(undefined);
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const trimmedUrl = url.trim();
    const parsed = linkUrlSchema.safeParse(trimmedUrl);
    if (parsed.success) onSave(trimmedUrl);
    else setError('Enter an address that starts with https:// or http://');
  }

  function cancelOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;

    event.preventDefault();
    onCancel();
  }
}
