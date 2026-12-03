import { err, errAsync, ok, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { IMAGE_SERVICE_UNAVAILABLE } from '../../image-client/image-client.errors.ts';
import { IMAGE_STILL_SHOWN, UNKNOWN_IMAGE } from '../image.errors.ts';
import type { OwnedImage } from '../image.schemas.ts';
import { createImageService, type ImageDeps, type ImageService } from '../image.service.ts';

const image: OwnedImage = {
  id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01',
  ownerId: 7,
  width: 1600,
  height: 900,
};

let deps: {
  imageRepo: Mocked<ImageDeps['imageRepo']>;
  imageClient: Mocked<ImageDeps['imageClient']>;
};
let imageService: ImageService;

beforeEach(() => {
  deps = {
    imageRepo: { delete: vi.fn(async () => ok(undefined)) },
    imageClient: {
      getOwnImageBy: vi.fn(() => okAsync(image)),
      deleteImage: vi.fn(() => okAsync(undefined)),
    },
  };
  imageService = createImageService(deps);
});

describe('getOwnImageBy', () => {
  test("answers media-service's image of the owner", async () => {
    const result = await imageService.getOwnImageBy(image.id, 7);

    expect(result._unsafeUnwrap()).toEqual(image);
    expect(deps.imageClient.getOwnImageBy).toHaveBeenCalledExactlyOnceWith(image.id, 7);
  });

  test('returns UNKNOWN_IMAGE when media-service has no such image of the owner', async () => {
    deps.imageClient.getOwnImageBy.mockImplementation(() => errAsync(UNKNOWN_IMAGE));

    const result = await imageService.getOwnImageBy(image.id, 8);

    expect(result._unsafeUnwrapErr()).toEqual(UNKNOWN_IMAGE);
  });
});

describe('deleteImage', () => {
  test("deletes core-service's copy, then the image in media-service", async () => {
    await imageService.deleteImage(image.id);

    expect(deps.imageRepo.delete).toHaveBeenCalledExactlyOnceWith(image.id);
    expect(deps.imageClient.deleteImage).toHaveBeenCalledExactlyOnceWith(image.id);
    expect(deps.imageRepo.delete.mock.invocationCallOrder[0]).toBeLessThan(
      deps.imageClient.deleteImage.mock.invocationCallOrder[0]!
    );
  });

  test('keeps an image that is still shown, without asking media-service to delete it', async () => {
    deps.imageRepo.delete.mockImplementation(async () => err(IMAGE_STILL_SHOWN));

    await imageService.deleteImage(image.id);

    expect(deps.imageClient.deleteImage).not.toHaveBeenCalled();
  });

  test('resolves when media-service is unavailable, with the copy deleted', async () => {
    deps.imageClient.deleteImage.mockImplementation(() => errAsync(IMAGE_SERVICE_UNAVAILABLE));

    await expect(imageService.deleteImage(image.id)).resolves.toBeUndefined();
    expect(deps.imageRepo.delete).toHaveBeenCalledExactlyOnceWith(image.id);
  });
});
