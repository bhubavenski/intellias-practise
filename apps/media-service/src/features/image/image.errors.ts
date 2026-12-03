export const UNSUPPORTED_IMAGE_TYPE: UnsupportedImageType = { type: 'UNSUPPORTED_IMAGE_TYPE' };

export const INVALID_IMAGE: InvalidImage = { type: 'INVALID_IMAGE' };

export const IMAGE_NOT_FOUND: ImageNotFound = { type: 'IMAGE_NOT_FOUND' };

export const UNKNOWN_IMAGE: UnknownImage = { type: 'UNKNOWN_IMAGE' };

export const MISSING_IMAGE: MissingImage = { type: 'MISSING_IMAGE' };

export const IMAGE_TOO_LARGE: ImageTooLarge = { type: 'IMAGE_TOO_LARGE' };

export type UnsupportedImageType = { type: 'UNSUPPORTED_IMAGE_TYPE' };

export type InvalidImage = { type: 'INVALID_IMAGE' };

export type ImageNotFound = { type: 'IMAGE_NOT_FOUND' };

/** The image doesn't exist, or another user uploaded it. */
export type UnknownImage = { type: 'UNKNOWN_IMAGE' };

export type MissingImage = { type: 'MISSING_IMAGE' };

export type ImageTooLarge = { type: 'IMAGE_TOO_LARGE' };
