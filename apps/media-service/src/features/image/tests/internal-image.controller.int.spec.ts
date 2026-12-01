import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import {
  createFakeObjectStorage,
  type FakeObjectStorage,
} from '../../../../test/fake-object-storage.ts';
import { makeImageFile } from '../../../../test/images.ts';
import { imageRepo } from '../../../../test/repos.ts';
import { createApp } from '../../../create-app.ts';
import { createImageService, type ImageService } from '../image.service.ts';

const ownerId = 7;

let objectStorage: FakeObjectStorage;
let imageService: ImageService;
let app: ReturnType<ReturnType<typeof createApp>['callback']>;

beforeEach(() => {
  objectStorage = createFakeObjectStorage();
  imageService = createImageService({ imageRepo, objectStorage });
  app = createApp({ imageService }).callback();
});

async function uploadImageOf(owner: number) {
  const uploaded = await imageService.uploadImage(owner, await makeImageFile(80, 60));
  return uploaded._unsafeUnwrap();
}

describe('GET /internal/images/:imageId', () => {
  test("answers the owner's image with its owner", async () => {
    const image = await uploadImageOf(ownerId);

    const response = await request(app).get(`/internal/images/${image.id}?ownerId=${ownerId}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ image: { id: image.id, ownerId, width: 80, height: 60 } });
  });

  test("answers 404 UNKNOWN_IMAGE for another user's image", async () => {
    const image = await uploadImageOf(ownerId + 1);

    const response = await request(app).get(`/internal/images/${image.id}?ownerId=${ownerId}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'UNKNOWN_IMAGE', message: 'The user has no such image' });
  });

  test('answers 404 UNKNOWN_IMAGE for an id that is not a UUID', async () => {
    const response = await request(app).get(`/internal/images/cover.jpg?ownerId=${ownerId}`);

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('UNKNOWN_IMAGE');
  });

  test('answers 400 INVALID_QUERY without the owner', async () => {
    const image = await uploadImageOf(ownerId);

    const response = await request(app).get(`/internal/images/${image.id}`);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_QUERY');
  });
});

describe('DELETE /internal/images/:imageId', () => {
  test('answers 204, and deletes the row and the file', async () => {
    const image = await uploadImageOf(ownerId);

    const response = await request(app).delete(`/internal/images/${image.id}`);

    expect(response.status).toBe(204);
    expect((await imageRepo.findById(image.id))._unsafeUnwrap()).toBeUndefined();
    expect(objectStorage.objects.size).toBe(0);
  });

  test('answers 204 for an image that does not exist, or an id that is not a UUID', async () => {
    const missingImageId = '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01';
    const unknown = await request(app).delete(`/internal/images/${missingImageId}`);
    const notAnId = await request(app).delete('/internal/images/cover.jpg');

    expect(unknown.status).toBe(204);
    expect(notAnId.status).toBe(204);
  });
});
