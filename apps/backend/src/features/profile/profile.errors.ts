export type UnknownAuthor = { type: 'UNKNOWN_AUTHOR' };

/** The user to follow or unfollow doesn't exist; USER_NOT_FOUND is about the signed-in user. */
export type UnknownUser = { type: 'UNKNOWN_USER' };

export type CannotFollowYourself = { type: 'CANNOT_FOLLOW_YOURSELF' };

export const UNKNOWN_AUTHOR: UnknownAuthor = { type: 'UNKNOWN_AUTHOR' };

export const UNKNOWN_USER: UnknownUser = { type: 'UNKNOWN_USER' };

export const CANNOT_FOLLOW_YOURSELF: CannotFollowYourself = { type: 'CANNOT_FOLLOW_YOURSELF' };
