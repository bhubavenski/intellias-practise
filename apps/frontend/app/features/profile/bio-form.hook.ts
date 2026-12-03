import { useForm } from 'react-hook-form';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type { RefreshError, ReplaceBioError } from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { usePrefillForms } from '~/prefill-forms';
import { SAMPLE_BIO } from '~/sample-form-values';
import { saveBio } from './profile.data';

export const MAX_BIO_LENGTH = 400;

const SESSION_ENDED = 'Your session has ended. Log out and log in again to save your bio.';

export function useBioForm(saved: string, onSaved: (bio: string) => void) {
  const prefillForms = usePrefillForms();
  const isPrefilled = saved === '' && prefillForms;
  const startingBio = isPrefilled ? SAMPLE_BIO : saved;
  const form = useForm<BioValues>({ defaultValues: { bio: startingBio } });
  const onSubmit = form.handleSubmit(save);
  const length = form.watch('bio').length;

  return { form, length, onSubmit };

  async function save({ bio }: BioValues) {
    const result = await withFreshAccessToken(() => saveBio(bio));

    result.match(onSaved, showSaveError);
  }

  function showSaveError(error: ReplaceBioError | RefreshError | CallError) {
    form.setError('bio', { message: saveErrorMessage(error) });
  }
}

function saveErrorMessage(error: ReplaceBioError | RefreshError | CallError): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'INVALID_BODY':
      return error.issues[0]?.message ?? SOMETHING_WENT_WRONG;
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return SESSION_ENDED;
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}

type BioValues = { bio: string };
