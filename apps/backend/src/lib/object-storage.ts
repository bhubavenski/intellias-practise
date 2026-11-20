import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  NoSuchKey,
  NotFound,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { Readable } from 'node:stream';

export type StoredObject = { body: Readable; contentType: string; size: number };

/** Files kept outside the database, by key. A failure to reach the storage is thrown. */
export type ObjectStorage = {
  /** Creates the bucket when it doesn't exist yet. */
  ensureBucket(): Promise<void>;
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** `undefined` when there's no object with the key. */
  get(key: string): Promise<StoredObject | undefined>;
  /** Deleting a key that has no object does nothing. */
  delete(key: string): Promise<void>;
};

type S3Settings = { endpoint: string; accessKey: string; secretKey: string; bucket: string };

/** Any S3 API, such as MinIO's. */
export function createS3ObjectStorage({
  endpoint,
  accessKey,
  secretKey,
  bucket,
}: S3Settings): ObjectStorage {
  const s3 = new S3Client({
    endpoint,
    // MinIO ignores the region, but the SDK needs one to sign the requests.
    region: 'us-east-1',
    // The bucket goes in the path, since MinIO doesn't serve buckets on subdomains.
    forcePathStyle: true,
    credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
  });

  return {
    async ensureBucket() {
      try {
        await s3.send(new HeadBucketCommand({ Bucket: bucket }));
      } catch (error) {
        if (!(error instanceof NotFound)) throw error;
        await s3.send(new CreateBucketCommand({ Bucket: bucket }));
      }
    },

    async put(key, body, contentType) {
      await s3.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType })
      );
    },

    async get(key) {
      try {
        const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        return {
          body: object.Body as Readable,
          contentType: object.ContentType ?? 'application/octet-stream',
          size: object.ContentLength ?? 0,
        };
      } catch (error) {
        if (error instanceof NoSuchKey) return undefined;
        throw error;
      }
    },

    async delete(key) {
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}
