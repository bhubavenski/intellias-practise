import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  CreatePostError,
  RefreshError,
  UploadImageError,
  ValidationIssue,
} from '~/api/generated';
import { COVER_SIZE_ERROR, COVER_TYPE_ERROR } from './cover-file';

export type PublishFailure = UploadImageError | CreatePostError | RefreshError | CallError;

export type PostFieldErrors = Partial<Record<PostField, string>>;

type PostField = 'cover' | 'title' | 'summary' | 'body' | 'tags' | 'book';

/** A failure shows under the fields it's about, or in a notification when it's about none. */
export type PublishFeedback =
  | { kind: 'fields'; errors: PostFieldErrors }
  | { kind: 'notification'; message: string };

const FIELD_OF_BODY_KEY: Record<string, PostField> = {
  title: 'title',
  summary: 'summary',
  body: 'body',
  tags: 'tags',
  bookKey: 'book',
  coverImageId: 'cover',
};

export function publishFeedback(error: PublishFailure): PublishFeedback {
  if ('type' in error) return notification(callErrorMessage(error));

  switch (error.code) {
    case 'INVALID_BODY':
      return issuesFeedback(error.issues);
    case 'UNKNOWN_BOOK':
      return fieldError('book', 'Open Library has no such book. Choose another one.');
    case 'BOOK_CATALOG_UNAVAILABLE':
      return notification("Open Library can't be reached to check the book. Try again soon.");
    case 'IMAGE_TOO_LARGE':
      return fieldError('cover', COVER_SIZE_ERROR);
    case 'UNSUPPORTED_IMAGE_TYPE':
      return fieldError('cover', COVER_TYPE_ERROR);
    case 'INVALID_IMAGE':
      return fieldError('cover', "This file can't be read as an image. Choose another one.");
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return notification(
        'Your session has ended. Log out and log in again to publish; the draft stays here.'
      );
    case 'MISSING_IMAGE':
    case 'IMAGE_IN_USE':
    case 'UNKNOWN_IMAGE':
    case 'UNKNOWN_POST':
    case 'NOT_REPOSTABLE':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return notification(SOMETHING_WENT_WRONG);
    default:
      return notification(unknownErrorMessage(error));
  }
}

/** Issues about a field show under it; any other issue makes the whole post fail. */
function issuesFeedback(issues: ValidationIssue[]): PublishFeedback {
  const errors: PostFieldErrors = {};
  for (const issue of issues) {
    const field = FIELD_OF_BODY_KEY[String(issue.path[0])];
    if (!field) return notification(SOMETHING_WENT_WRONG);
    errors[field] ??= issue.message;
  }

  return { kind: 'fields', errors };
}

function fieldError(field: PostField, message: string): PublishFeedback {
  return { kind: 'fields', errors: { [field]: message } };
}

function notification(message: string): PublishFeedback {
  return { kind: 'notification', message };
}
