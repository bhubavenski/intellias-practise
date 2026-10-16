import { LinkIcon } from '@heroicons/react/24/outline';
import type { FormEventHandler } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Button } from '~/components/ui/button';
import { ErrorAlert } from '~/components/ui/error-alert';
import { TextField } from '~/components/ui/text-field';
import type { SocialLinksValues } from './social-links-editor.hook';

type SocialLinksFormProps = {
  form: UseFormReturn<SocialLinksValues>;
  onSubmit: FormEventHandler;
  onCancel: () => void;
};

export function SocialLinksForm({ form, onSubmit, onCancel }: SocialLinksFormProps) {
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;
  const saveLabel = isSubmitting ? 'Saving…' : 'Save';
  const rootError = errors.root?.message;

  return (
    <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
      <TextField
        label="LinkedIn"
        type="url"
        inputMode="url"
        icon={<LinkIcon className="size-4" />}
        placeholder="https://www.linkedin.com/in/your-name"
        hint="Leave it empty to remove the link."
        error={errors.linkedin?.message}
        {...register('linkedin')}
      />
      <TextField
        label="X"
        type="url"
        inputMode="url"
        icon={<LinkIcon className="size-4" />}
        placeholder="https://x.com/your_handle"
        hint="Leave it empty to remove the link."
        error={errors.x?.message}
        {...register('x')}
      />

      {rootError && <ErrorAlert>{rootError}</ErrorAlert>}

      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {saveLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
