import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import sharp from 'sharp';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import {
  createFakeObjectStorage,
  type FakeObjectStorage,
} from '../../../../test/fake-object-storage.ts';
import { makeImageFile, makePhotoWithExif, makeSidewaysPhoto } from '../../../../test/images.ts';
import type { StoredImage } from '../image.schemas.ts';
import { createImageService, type ImageRepo, type ImageService } from '../image.service.ts';

const ownerId = 7;

let imageRepo: Mocked<ImageRepo>;
let objectStorage: FakeObjectStorage;
let imageService: ImageService;

beforeEach(() => {
  imageRepo = {
    create: vi.fn(async () => ok(undefined)),
    findById: vi.fn(),
    delete: vi.fn(async () => ok(undefined)),
  };
  objectStorage = createFakeObjectStorage();
  imageService = createImageService({ imageRepo, objectStorage });
});

/** The file stored for the image that the upload answered. */
async function storedFileOf(id: string) {
  const stored = objectStorage.objects.get(`${id}.webp`);
  if (stored === undefined) throw new Error(`Nothing is stored for ${id}`);
  return { ...stored, metadata: await sharp(stored.body).metadata() };
}

describe('uploadImage', () => {
  test.each(['jpeg', 'png', 'webp'] as const)(
    'stores a %s as a WebP of the same size, and saves its row',
    async (format) => {
      const result = await imageService.uploadImage(ownerId, await makeImageFile(400, 300, format));

      const image = result._unsafeUnwrap();
      const stored = await storedFileOf(image.id);
      expect(image).toEqual({ id: expect.any(String), width: 400, height: 300 });
      expect(stored.contentType).toBe('image/webp');
      expect(stored.metadata).toMatchObject({ format: 'webp', width: 400, height: 300 });
      expect(imageRepo.create).toHaveBeenCalledExactlyOnceWith<[StoredImage]>({
        id: image.id,
        ownerId,
        width: 400,
        height: 300,
        sizeBytes: stored.body.length,
      });
    }
  );

  test('shrinks an image to 2048 pixels on its longer side, keeping its proportions', async () => {
    const result = await imageService.uploadImage(ownerId, await makeImageFile(4096, 1024));

    expect(result._unsafeUnwrap()).toMatchObject({ width: 2048, height: 512 });
  });

  test('turns a photo upright by its EXIF orientation', async () => {
    const result = await imageService.uploadImage(ownerId, await makeSidewaysPhoto(400, 300));

    expect(result._unsafeUnwrap()).toMatchObject({ width: 300, height: 400 });
  });

  test("drops the file's EXIF metadata", async () => {
    const result = await imageService.uploadImage(ownerId, await makePhotoWithExif());

    const stored = await storedFileOf(result._unsafeUnwrap().id);
    expect(stored.metadata.exif).toBeUndefined();
  });

  test.each([
    { file: () => makeImageFile(40, 30, 'gif'), what: 'a GIF' },
    { file: async () => Buffer.from('%PDF-1.7 not an image'), what: 'a PDF' },
    { file: async () => Buffer.from('plain text'), what: 'a file of no known type' },
  ])('returns UNSUPPORTED_IMAGE_TYPE for $what, and stores nothing', async ({ file }) => {
    const result = await imageService.uploadImage(ownerId, await file());

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNSUPPORTED_IMAGE_TYPE' });
    expect(objectStorage.objects.size).toBe(0);
    expect(imageRepo.create).not.toHaveBeenCalled();
  });

  test('returns INVALID_IMAGE for a JPEG cut short, and stores nothing', async () => {
    const jpeg = await makeImageFile(400, 300);

    const result = await imageService.uploadImage(ownerId, jpeg.subarray(0, 200));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'INVALID_IMAGE' });
    expect(objectStorage.objects.size).toBe(0);
  });

  test('returns OWNER_NOT_FOUND for a deleted owner, and deletes the stored file', async () => {
    imageRepo.create.mockImplementation(async () =>
      err({
        type: 'INVALID_REF',
        entity: 'image',
        key: 'ownerId',
        cause: new DatabaseError('insert violates foreign key constraint', 0, 'error'),
      })
    );

    const result = await imageService.uploadImage(ownerId, await makeImageFile(40, 30));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'OWNER_NOT_FOUND' });
    expect(objectStorage.objects.size).toBe(0);
  });
});

describe('getOwnImageBy', () => {
  test("returns the owner's image without its owner and size in bytes", async () => {
    const row = { id: 'image-id', ownerId, width: 40, height: 30, sizeBytes: 100 };
    imageRepo.findById.mockImplementation(async () => ok(row));

    const result = await imageService.getOwnImageBy('image-id', ownerId);

    expect(result._unsafeUnwrap()).toEqual({ id: 'image-id', width: 40, height: 30 });
  });

  test("returns UNKNOWN_IMAGE for another user's image", async () => {
    const row = { id: 'image-id', ownerId: ownerId + 1, width: 40, height: 30, sizeBytes: 100 };
    imageRepo.findById.mockImplementation(async () => ok(row));

    const result = await imageService.getOwnImageBy('image-id', ownerId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_IMAGE' });
  });

  test('returns UNKNOWN_IMAGE for an id nobody has', async () => {
    imageRepo.findById.mockImplementation(async () => ok(undefined));

    const result = await imageService.getOwnImageBy('image-id', ownerId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_IMAGE' });
  });
});

describe('deleteImage', () => {
  test('deletes the row and the stored file', async () => {
    const uploaded = await imageService.uploadImage(ownerId, await makeImageFile(40, 30));
    const { id } = uploaded._unsafeUnwrap();

    await imageService.deleteImage(id);

    expect(imageRepo.delete).toHaveBeenCalledExactlyOnceWith(id);
    expect(objectStorage.objects.size).toBe(0);
  });

  test('keeps the stored file of an image that is still shown', async () => {
    const uploaded = await imageService.uploadImage(ownerId, await makeImageFile(40, 30));
    imageRepo.delete.mockImplementation(async () =>
      err({
        type: 'IN_USE',
        entity: 'image',
        by: 'post',
        cause: new DatabaseError('delete violates foreign key constraint', 0, 'error'),
      })
    );

    await imageService.deleteImage(uploaded._unsafeUnwrap().id);

    expect(objectStorage.objects.size).toBe(1);
  });
});

describe('getImageFileBy', () => {
  test('returns the stored file of an image that has a row', async () => {
    const uploaded = await imageService.uploadImage(ownerId, await makeImageFile(40, 30));
    const { id } = uploaded._unsafeUnwrap();
    imageRepo.findById.mockImplementation(async () =>
      ok({ id, ownerId, width: 40, height: 30, sizeBytes: 100 })
    );

    const result = await imageService.getImageFileBy(id);

    expect(result._unsafeUnwrap()).toMatchObject({ contentType: 'image/webp' });
  });

  test('returns IMAGE_NOT_FOUND for a file whose row is gone, without reading it', async () => {
    const uploaded = await imageService.uploadImage(ownerId, await makeImageFile(40, 30));
    imageRepo.findById.mockImplementation(async () => ok(undefined));
    const get = vi.spyOn(objectStorage, 'get');

    const result = await imageService.getImageFileBy(uploaded._unsafeUnwrap().id);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_NOT_FOUND' });
    expect(get).not.toHaveBeenCalled();
  });
});
