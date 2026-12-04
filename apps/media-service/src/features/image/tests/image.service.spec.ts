import { ok } from 'neverthrow';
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
    findIdsByOwner: vi.fn(async () => ok([])),
    deleteByOwner: vi.fn(async () => ok(undefined)),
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

  test('deletes the stored file and throws when the row is not saved', async () => {
    imageRepo.create.mockRejectedValue(new Error('image.create failed [CONNECTION_ERROR]'));

    const upload = imageService.uploadImage(ownerId, await makeImageFile(40, 30));

    await expect(upload).rejects.toThrow('image.create failed [CONNECTION_ERROR]');
    expect(objectStorage.objects.size).toBe(0);
  });
});

describe('getOwnImageBy', () => {
  test("returns the owner's image with its owner, without its size in bytes", async () => {
    const row = { id: 'image-id', ownerId, width: 40, height: 30, sizeBytes: 100 };
    imageRepo.findById.mockImplementation(async () => ok(row));

    const result = await imageService.getOwnImageBy('image-id', ownerId);

    expect(result._unsafeUnwrap()).toEqual({ id: 'image-id', ownerId, width: 40, height: 30 });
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

  test('fails nothing for an image that does not exist', async () => {
    await expect(imageService.deleteImage('missing-image-id')).resolves.toBeUndefined();
  });
});

describe('deleteImagesOf', () => {
  async function uploadSmallImage() {
    const uploaded = await imageService.uploadImage(ownerId, await makeImageFile(40, 30));
    return uploaded._unsafeUnwrap();
  }

  test("deletes the files of the owner's images, then their rows", async () => {
    const first = await uploadSmallImage();
    const second = await uploadSmallImage();
    imageRepo.findIdsByOwner.mockImplementation(async () => ok([first.id, second.id]));
    const deleteFile = vi.spyOn(objectStorage, 'delete');

    await imageService.deleteImagesOf(ownerId);

    expect(objectStorage.objects.size).toBe(0);
    expect(imageRepo.deleteByOwner).toHaveBeenCalledExactlyOnceWith(ownerId);
    expect(deleteFile.mock.invocationCallOrder.at(-1)).toBeLessThan(
      imageRepo.deleteByOwner.mock.invocationCallOrder[0]!
    );
  });

  test("keeps the rows when a file can't be deleted, so that a retry finds the files", async () => {
    const imageId = '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01';
    imageRepo.findIdsByOwner.mockImplementation(async () => ok([imageId]));
    vi.spyOn(objectStorage, 'delete').mockRejectedValue(new Error('MinIO is down'));

    await expect(imageService.deleteImagesOf(ownerId)).rejects.toThrow('MinIO is down');
    expect(imageRepo.deleteByOwner).not.toHaveBeenCalled();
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

  test('returns IMAGE_NOT_FOUND for an image that has a row but whose file is gone', async () => {
    imageRepo.findById.mockImplementation(async () =>
      ok({ id: 'a-deleted-file', ownerId, width: 40, height: 30, sizeBytes: 100 })
    );

    const result = await imageService.getImageFileBy('a-deleted-file');

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_NOT_FOUND' });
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
