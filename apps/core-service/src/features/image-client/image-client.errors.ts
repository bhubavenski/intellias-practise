export const IMAGE_SERVICE_UNAVAILABLE: ImageServiceUnavailable = {
  type: 'IMAGE_SERVICE_UNAVAILABLE',
};

/** media-service couldn't be reached, didn't answer in time, or failed with a 5xx. */
export type ImageServiceUnavailable = { type: 'IMAGE_SERVICE_UNAVAILABLE' };
