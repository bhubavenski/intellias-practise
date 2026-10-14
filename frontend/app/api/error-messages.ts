import type { CallError } from './errors';

export const SOMETHING_WENT_WRONG = 'Something went wrong. Please try again.';

/** What to tell the user about a call that failed without an error body from the API. */
export function callErrorMessage(error: CallError): string {
  return error.type === 'NETWORK_ERROR'
    ? "Can't reach the server. Check your connection."
    : SOMETHING_WENT_WRONG;
}

/**
 * What to tell the user about an error code that this page's copy of the spec doesn't list, from an
 * API newer than the page. Its `never` parameter makes a switch over the codes that calls it in
 * `default` exhaustive: the compiler asks for a case when the spec gets a new code.
 */
export function unknownErrorMessage(_error: never): string {
  return SOMETHING_WENT_WRONG;
}
