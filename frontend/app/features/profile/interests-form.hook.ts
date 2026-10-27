import { useController, useForm } from 'react-hook-form';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { RefreshError, ReplaceInterestsError, Tag, ValidationIssue } from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { usePrefillForms } from '~/prefill-forms';
import { SAMPLE_INTERESTS } from '~/sample-form-values';
import { saveInterests } from './profile.data';

type InterestsValues = { interests: string[] };

const SESSION_ENDED = 'Your session has ended. Log out and log in again to save your interests.';

export function useInterestsForm(saved: Tag[], onSaved: (interests: Tag[]) => void) {
  const prefillForms = usePrefillForms();
  const isPrefilled = saved.length === 0 && prefillForms;
  const startingNames = isPrefilled ? SAMPLE_INTERESTS : saved.map(nameOf);
  const form = useForm<InterestsValues>({ defaultValues: { interests: startingNames } });
  const { field } = useController({ name: 'interests', control: form.control });
  const { errors, isSubmitting } = form.formState;
  const onSubmit = form.handleSubmit(save);

  return {
    names: field.value,
    setNames: field.onChange,
    interestsError: errors.interests?.message,
    rootError: errors.root?.message,
    isSubmitting,
    onSubmit,
  };

  async function save(values: InterestsValues) {
    const result = await withFreshAccessToken(() => saveInterests(values.interests));

    result.match(onSaved, showSaveError);
  }

  function showSaveError(error: ReplaceInterestsError | RefreshError | CallError) {
    if ('type' in error) {
      form.setError('root', { message: callErrorMessage(error) });
      return;
    }

    switch (error.code) {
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
      const isAboutInterests = issue.path[0] === 'interests';
      form.setError(isAboutInterests ? 'interests' : 'root', { message: issue.message });
    }
  }
}

function nameOf(tag: Tag) {
  return tag.name;
}
