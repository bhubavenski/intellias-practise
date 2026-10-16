import { LockClosedIcon } from '@heroicons/react/24/outline';
import { useId } from 'react';
import { Button } from '~/components/ui/button';
import { ErrorAlert } from '~/components/ui/error-alert';
import { PasswordField } from '~/components/ui/password-field';
import { useDeleteAccountForm } from './delete-account.hook';

export function DeleteAccountForm() {
  const headingId = useId();
  const { form, onSubmit } = useDeleteAccountForm();
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;
  const submitLabel = isSubmitting ? 'Deleting account…' : 'Delete account';
  const rootError = errors.root?.message;

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8"
    >
      <h2 id={headingId} className="text-xl font-medium tracking-tight">
        Delete account
      </h2>
      <p className="mt-2 text-sm text-ink-700">
        Your account is deleted for good, and you're signed out. This can't be undone.
      </p>

      <form className="mt-6 flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        <PasswordField
          label="Password"
          icon={<LockClosedIcon className="size-4" />}
          placeholder="Your password"
          hint="Enter your password to confirm."
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password', { required: 'Enter your password' })}
        />

        {rootError && <ErrorAlert>{rootError}</ErrorAlert>}

        <Button type="submit" variant="danger" disabled={isSubmitting} className="self-start">
          {submitLabel}
        </Button>
      </form>
    </section>
  );
}
