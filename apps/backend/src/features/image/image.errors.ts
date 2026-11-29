export const UNSUPPORTED_IMAGE_TYPE: UnsupportedImageType = { type: 'UNSUPPORTED_IMAGE_TYPE' };

export const INVALID_IMAGE: InvalidImage = { type: 'INVALID_IMAGE' };

export const IMAGE_NOT_FOUND: ImageNotFound = { type: 'IMAGE_NOT_FOUND' };

export const UNKNOWN_IMAGE: UnknownImage = { type: 'UNKNOWN_IMAGE' };

export const OWNER_NOT_FOUND: OwnerNotFound = { type: 'OWNER_NOT_FOUND' };

export const MISSING_IMAGE: MissingImage = { type: 'MISSING_IMAGE' };

export const IMAGE_TOO_LARGE: ImageTooLarge = { type: 'IMAGE_TOO_LARGE' };

export const IMAGE_STILL_SHOWN: ImageStillShown = { type: 'IMAGE_STILL_SHOWN' };

export type UnsupportedImageType = { type: 'UNSUPPORTED_IMAGE_TYPE' };

export type InvalidImage = { type: 'INVALID_IMAGE' };

export type ImageNotFound = { type: 'IMAGE_NOT_FOUND' };

export type UnknownImage = { type: 'UNKNOWN_IMAGE' };

/** The uploader was deleted after their access token was issued. */
export type OwnerNotFound = { type: 'OWNER_NOT_FOUND' };

export type MissingImage = { type: 'MISSING_IMAGE' };

export type ImageTooLarge = { type: 'IMAGE_TOO_LARGE' };

/** A post's cover or a user's avatar or cover is the image. */
export type ImageStillShown = { type: 'IMAGE_STILL_SHOWN' };
