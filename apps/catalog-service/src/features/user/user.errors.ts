export const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };

/** The backend has no such user, e.g. one that was deleted after their token was issued. */
export type UserNotFound = { type: 'USER_NOT_FOUND' };
