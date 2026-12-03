import { createS3ObjectStorage } from '@library-community/service-lib';
import { CONFIG } from './config.ts';

/** The bucket of the uploaded files, such as the posts' covers. */
export const objectStorage = createS3ObjectStorage({
  endpoint: CONFIG.STORAGE_ENDPOINT,
  accessKey: CONFIG.STORAGE_ACCESS_KEY,
  secretKey: CONFIG.STORAGE_SECRET_KEY,
  bucket: CONFIG.STORAGE_BUCKET,
});
