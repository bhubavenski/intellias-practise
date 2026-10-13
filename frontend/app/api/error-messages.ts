import type { CallError } from './errors';

export const SOMETHING_WENT_WRONG = 'Something went wrong. Please try again.';

/** What to tell the user about a call that failed without an error body from the API. */
export function callErrorMessage(error: CallError): string {
  return error.type === 'NETWORK_ERROR'
    ? "Can't reach the server. Check your connection."
    : SOMETHING_WENT_WRONG;
}
