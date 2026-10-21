import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CommentsFailure } from './comment.queries';

const SESSION_ENDED = 'Your session has ended. Log out and log in again to use the comments.';

export function commentsErrorMessage(error: CommentsFailure): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'POST_NOT_FOUND':
      return 'This post is gone.';
    case 'COMMENT_NOT_FOUND':
      return 'This comment is gone.';
    case 'NOT_COMMENT_AUTHOR':
      return 'You can change only your own comments.';
    case 'UNKNOWN_COMMENT':
      return 'The comment you replied to is gone.';
    case 'REPLY_TO_REPLY':
      return "A reply can't be replied to.";
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return SESSION_ENDED;
    case 'INVALID_QUERY':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}
