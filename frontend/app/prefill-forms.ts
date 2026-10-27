import { createContext, use } from 'react';

/**
 * Whether a form that would start empty starts with sample data. The root route sets it from the
 * server's `PREFILL_FORMS`.
 */
export const PrefillFormsContext = createContext(false);

export function usePrefillForms(): boolean {
  return use(PrefillFormsContext);
}
