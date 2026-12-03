import { useForm } from 'react-hook-form';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  DeleteAccountError,
  PasswordConfirmation,
  RefreshError,
  ValidationIssue,
} from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { useAuth } from '~/features/auth/auth-provider';
import { usePrefillForms } from '~/prefill-forms';
import { SAMPLE_PASSWORD_CONFIRMATION } from '~/sample-form-values';
import { deleteUserAccount } from './profile.data';

const SESSION_ENDED = 'Your session has ended. Log out and log in again to delete your account.';

export function useDeleteAccountForm() {
  const prefillForms = usePrefillForms();
  const startingPassword = prefillForms ? SAMPLE_PASSWORD_CONFIRMATION : '';
  const form = useForm<PasswordConfirmation>({ defaultValues: { password: startingPassword } });
  const { endSession } = useAuth();
  const onSubmit = form.handleSubmit(deleteAccount);

  return { form, onSubmit };

  async function deleteAccount({ password }: PasswordConfirmation) {
    const result = await withFreshAccessToken(() => deleteUserAccount(password));

    await result.match(endSession, showDeleteError);
  }

  function showDeleteError(error: DeleteAccountError | RefreshError | CallError) {
    if ('type' in error) {
      form.setError('root', { message: callErrorMessage(error) });
      return;
    }

    switch (error.code) {
      case 'WRONG_PASSWORD':
        form.setError('password', { message: error.message });
        return;
      case 'INVALID_BODY':
        showIssues(error.issues);
        return;
      case 'MISSING_ACCESS_TOKEN':
      case 'ACCESS_TOKEN_EXPIRED':
      case 'INVALID_ACCESS_TOKEN':
      case 'MISSING_REFRESH_TOKEN':
      case 'REFRESH_TOKEN_EXPIRED':
      case 'INVALID_REFRESH_TOKEN':
        form.setError('root', { message: SESSION_ENDED });
        return;
      case 'INVALID_JSON':
      case 'INTERNAL_ERROR':
        form.setError('root', { message: SOMETHING_WENT_WRONG });
        return;
      default:
        form.setError('root', { message: unknownErrorMessage(error) });
    }
  }

  function showIssues(issues: ValidationIssue[]) {
    for (const issue of issues) {
      const field = issue.path[0] === 'password' ? 'password' : 'root';
      form.setError(field, { message: issue.message });
    }
  }
}
