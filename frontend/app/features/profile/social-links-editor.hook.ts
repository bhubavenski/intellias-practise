import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  RefreshError,
  ReplaceSocialLinksError,
  SocialLinks,
  ValidationIssue,
} from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { saveSocialLinks } from './profile.data';

export type SocialLinksValues = Record<keyof SocialLinks, string>;

const SESSION_ENDED = 'Your session has ended. Log out and log in again to save your links.';

/** A URL typed without its scheme, such as `x.com/ivan`, gets `https://`. */
const HAS_SCHEME = /^[a-z][a-z\d+.-]*:\/\//i;

export function useSocialLinksEditor(saved: SocialLinks, onSaved?: (links: SocialLinks) => void) {
  const [isEditing, setIsEditing] = useState(false);
  const form = useForm<SocialLinksValues>({ defaultValues: toValues(saved) });
  const onSubmit = form.handleSubmit(save);

  return { isEditing, form, onSubmit, startEditing, cancel };

  function startEditing() {
    form.reset(toValues(saved));
    setIsEditing(true);
  }

  function cancel() {
    form.reset(toValues(saved));
    setIsEditing(false);
  }

  async function save(values: SocialLinksValues) {
    const result = await withFreshAccessToken(() => saveSocialLinks(toLinks(values)));

    result.match((stored) => {
      onSaved?.(stored);
      setIsEditing(false);
    }, showSaveError);
  }

  function showSaveError(error: ReplaceSocialLinksError | RefreshError | CallError) {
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
      const field = issue.path[0];
      const isFormField = field === 'linkedin' || field === 'x';
      form.setError(isFormField ? field : 'root', { message: issue.message });
    }
  }
}

function toValues(links: SocialLinks): SocialLinksValues {
  return { linkedin: links.linkedin ?? '', x: links.x ?? '' };
}

/** An empty field removes its link. */
function toLinks(values: SocialLinksValues): SocialLinks {
  return { linkedin: toUrl(values.linkedin), x: toUrl(values.x) };
}

function toUrl(value: string): string | null {
  const url = value.trim();
  if (url === '') return null;
  return HAS_SCHEME.test(url) ? url : `https://${url}`;
}
