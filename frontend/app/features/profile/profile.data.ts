import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import { deleteAccount, type DeleteAccountError } from '~/api/generated';

export function deleteUserAccount(
  password: string
): ResultAsync<void, DeleteAccountError | CallError> {
  return send(deleteAccount({ body: { password } })).andThen(toResult);
}
