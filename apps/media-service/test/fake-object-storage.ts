import type { ObjectStorage } from '@library-community/service-lib';
import { Readable } from 'node:stream';

/** Keeps the objects in memory, for the tests that don't check MinIO itself. */
export function createFakeObjectStorage(): FakeObjectStorage {
  const objects = new Map<string, { body: Buffer; contentType: string }>();

  return {
    objects,
    async ensureBucket() {},
    async put(key, body, contentType) {
      objects.set(key, { body, contentType });
    },
    async get(key) {
      const object = objects.get(key);
      if (object === undefined) return undefined;
      return {
        body: Readable.from(object.body),
        contentType: object.contentType,
        size: object.body.length,
      };
    },
    async delete(key) {
      objects.delete(key);
    },
  };
}

export type FakeObjectStorage = ObjectStorage & {
  /** What's stored, by key. */
  objects: Map<string, { body: Buffer; contentType: string }>;
};
