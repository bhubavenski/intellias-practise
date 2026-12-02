export const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };

/** core-service has no such user, e.g. one that was deleted after their token was issued. */
export type UserNotFound = { type: 'USER_NOT_FOUND' };
